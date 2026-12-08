
from pathlib import Path
import re
import sqlite3
import json
from datetime import datetime

from flask import Flask, request, jsonify, render_template
from owlready2 import World, sync_reasoner


app = Flask(__name__)


# ==========================================
# PROJECT CONFIGURATION
# ==========================================

BASE_DIR = Path(__file__).resolve().parent

OWL_FILE = BASE_DIR / "ontology" / "LicenseLens.owl"

DB_FILE = BASE_DIR / "reports.db"

ONTOLOGY_IRI = "http://example.org/licenselens"


# ==========================================
# DATABASE INITIALIZATION
# ==========================================

def init_db():

    with sqlite3.connect(DB_FILE) as conn:

        conn.execute("""
            CREATE TABLE IF NOT EXISTS analysis_reports (

                id INTEGER PRIMARY KEY AUTOINCREMENT,

                project TEXT NOT NULL,

                created_at TEXT NOT NULL,

                status TEXT NOT NULL,

                review_required INTEGER NOT NULL,

                result_json TEXT NOT NULL

            )
        """)


def save_analysis_report(result):

    with sqlite3.connect(DB_FILE) as conn:

        conn.execute("""

            INSERT INTO analysis_reports

            (project, created_at, status, review_required, result_json)

            VALUES (?, ?, ?, ?, ?)

        """, (

            result["project"],

            datetime.now().astimezone().isoformat(
                timespec="seconds"
            ),

            result["status"],

            int(result["review_required"]),

            json.dumps(result, ensure_ascii=False)

        ))


# ==========================================
# HOME PAGE
# ==========================================

@app.get("/")
def home():

    return render_template("index.html")


# ==========================================
# HELPER FUNCTIONS
# ==========================================

def clean_identifier(value):

    value = re.sub(
        r"[^A-Za-z0-9_]+",
        "_",
        value
    )

    return value.strip("_") or "Item"


def resolve_license(onto, license_name):

    normalized = re.sub(
        r"[^a-z0-9]",
        "",
        str(license_name).lower()
    )

    if normalized in ["mit", "mitlicense"]:

        return onto.MIT_License, "MIT"

    if normalized in [

        "gpl3",
        "gpl30",
        "gplv3",
        "gnugeneralpubliclicensev3",
        "gnugeneralpubliclicenseversion3"

    ]:

        return onto.GPL3_License, "GPL-3.0"

    raise ValueError(

        f"Unsupported license: {license_name}. "

        "Currently supported: MIT and GPL-3.0"

    )


# ==========================================
# HEALTH CHECK API
# ==========================================

@app.get("/api/health")
def health():

    return jsonify({

        "status": "running",

        "ontology_exists": OWL_FILE.exists(),

        "supported_licenses": [
            "MIT",
            "GPL-3.0"
        ]

    })


# ==========================================
# PROJECT ANALYSIS API
# ==========================================

@app.post("/api/analyze")
def analyze():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):

        return jsonify({
            "error": "Invalid JSON body"
        }), 400

    project_name = str(
        data.get("project_name", "")
    ).strip()

    packages_data = data.get("packages")

    project_dependencies = data.get(
        "project_dependencies",
        []
    )

    if not project_name:

        return jsonify({
            "error": "Project name is required"
        }), 400

    if not isinstance(packages_data, list):

        return jsonify({
            "error": "Packages must be a list"
        }), 400

    if not isinstance(project_dependencies, list):

        return jsonify({
            "error": "Project dependencies must be a list"
        }), 400

    if not OWL_FILE.exists():

        return jsonify({
            "error": "Ontology file not found"
        }), 500

    # ======================================
    # VALIDATE PACKAGE INFORMATION
    # ======================================

    package_names = set()

    for package in packages_data:

        if not isinstance(package, dict):

            return jsonify({
                "error": "Invalid package data"
            }), 400

        name = str(
            package.get("name", "")
        ).strip()

        if not name or name in package_names:

            return jsonify({

                "error":
                "Package names must be non-empty and unique"

            }), 400

        package_names.add(name)

        if not isinstance(
            package.get("dependencies", []),
            list
        ):

            return jsonify({

                "error":
                f"Invalid dependencies for {name}"

            }), 400

    for package in packages_data:

        for dependency in package.get(
            "dependencies", []
        ):

            if dependency not in package_names:

                return jsonify({

                    "error":
                    f"Unknown dependency: {dependency}"

                }), 400

    for dependency in project_dependencies:

        if dependency not in package_names:

            return jsonify({

                "error":
                f"Unknown project dependency: {dependency}"

            }), 400

    # ======================================
    # LOAD ONTOLOGY
    # ======================================

    world = World()

    try:

        onto = world.get_ontology(
            ONTOLOGY_IRI
        )

        with OWL_FILE.open("rb") as owl_file:

            onto.load(fileobj=owl_file)

        package_entities = {}

        entity_names = {}

        license_labels = {}

        # ==================================
        # CREATE PROJECT AND PACKAGES
        # ==================================

        with onto:

            project = onto.SoftwareProject(
                "InputProject"
            )

            project.projectName = [
                project_name
            ]

            # Create packages

            for index, item in enumerate(
                packages_data,
                start=1
            ):

                original_name = item["name"]

                internal_name = (

                    f"InputPackage_{index}_"

                    f"{clean_identifier(original_name)}"

                )

                package = onto.SoftwarePackage(
                    internal_name
                )

                package.packageVersion = [

                    str(
                        item.get("version", "unknown")
                    )

                ]

                license_entity, license_label = (
                    resolve_license(
                        onto,
                        item.get("license", "")
                    )
                )

                package.hasLicense.append(
                    license_entity
                )

                package_entities[
                    original_name
                ] = package

                entity_names[
                    package
                ] = original_name

                license_labels[
                    license_entity
                ] = license_label

            # ==================================
            # CONNECT PACKAGE DEPENDENCIES
            # ==================================

            for item in packages_data:

                source = package_entities[
                    item["name"]
                ]

                for dependency in item.get(
                    "dependencies", []
                ):

                    target = package_entities[
                        dependency
                    ]

                    source.directlyDependsOn.append(
                        target
                    )

            # ==================================
            # CONNECT PROJECT DEPENDENCIES
            # ==================================

            for dependency in project_dependencies:

                project.directlyDependsOn.append(
                    package_entities[dependency]
                )

        # ======================================
        # RUN HERMIT REASONER
        # ======================================

        sync_reasoner(

            [onto],

            infer_property_values=True,

            debug=0

        )

        # ======================================
        # COLLECT INFERRED RESULTS
        # ======================================

        direct = set(
            project.directlyDependsOn
        )

        inferred_dependencies = set(
            project.dependsOn
        )

        all_dependencies = (
            direct | inferred_dependencies
        )

        indirect = (
            all_dependencies - direct
        )

        detected_licenses = set(
            project.hasDependencyLicense
        )

        review_required = (

            onto.ReviewRequiredProject
            in project.is_a

        )

        # ======================================
        # BUILD ANALYSIS RESULT
        # ======================================

        result = {

            "project": project_name,

            "direct_dependencies": sorted(

                entity_names[item]
                for item in direct

            ),

            "indirect_dependencies": sorted(

                entity_names[item]
                for item in indirect

            ),

            "all_dependencies": sorted(

                entity_names[item]
                for item in all_dependencies

            ),

            "detected_licenses": sorted(

                license_labels.get(
                    item,
                    item.name
                )

                for item in detected_licenses

            ),

            "classification": sorted(

                item.name

                for item in project.is_a

                if hasattr(item, "name")

            ),

            "review_required": review_required,

            "status": (

                "REVIEW_REQUIRED"

                if review_required

                else "NO_REVIEW_TRIGGER_FOUND"

            )

        }

        # ======================================
        # SAVE REPORT AUTOMATICALLY
        # ======================================

        save_analysis_report(result)

        # ======================================
        # RETURN RESULT TO FRONTEND
        # ======================================

        return jsonify(result)

    except ValueError as error:

        return jsonify({

            "error": str(error)

        }), 400

    except Exception as error:

        app.logger.exception(
            "LicenseLens analysis failed"
        )

        return jsonify({

            "error": "Analysis failed",

            "details": str(error)

        }), 500

    finally:

        world.close()


# ==========================================
# ANALYSIS REPORTS API
# ==========================================

@app.route("/api/reports", methods=["GET"])
def get_reports():

    with sqlite3.connect(DB_FILE) as conn:

        conn.row_factory = sqlite3.Row

        rows = conn.execute("""

            SELECT *

            FROM analysis_reports

            ORDER BY id DESC

        """).fetchall()

    reports = []

    for row in rows:

        reports.append({

            "id": row["id"],

            "project": row["project"],

            "created_at": row["created_at"],

            "status": row["status"],

            "review_required": bool(
                row["review_required"]
            ),

            "result": json.loads(
                row["result_json"]
            )

        })

    return jsonify(reports)


# ==========================================
# START APPLICATION
# ==========================================

init_db()


if __name__ == "__main__":

    app.run(

        host="127.0.0.1",

        port=5000,

        debug=True

    )
