
from pathlib import Path
from owlready2 import get_ontology, sync_reasoner

# Locate the OWL file
BASE_DIR = Path(__file__).resolve().parent
OWL_FILE = BASE_DIR / "ontology" / "LicenseLens.owl"

if not OWL_FILE.exists():
    raise FileNotFoundError(f"Ontology not found: {OWL_FILE}")

# Load ontology
print("Loading LicenseLens ontology...")

with OWL_FILE.open("rb") as owl_file:
    onto = get_ontology("http://example.org/licenselens").load(
        fileobj=owl_file
    )

print("Ontology loaded successfully!")
print("Ontology IRI:", onto.base_iri)

# Run HermiT Reasoner
print("\nRunning HermiT Reasoner...")

with onto:
    sync_reasoner(infer_property_values=True, debug=1)

print("\nReasoning completed!")

# Get ProjectAlpha
project = onto.search_one(
    iri="http://example.org/licenselens#ProjectAlpha"
)

if project is None:
    raise RuntimeError("ProjectAlpha was not found!")

def get_names(items):
    return sorted(
        item.name for item in items
        if hasattr(item, "name")
    )


# Display reasoning results

direct_dependencies = set(project.directlyDependsOn)
reasoned_dependencies = set(project.dependsOn)

all_dependencies = direct_dependencies | reasoned_dependencies
indirect_dependencies = reasoned_dependencies - direct_dependencies

print("\n========== LICENSELENS RESULTS ==========")

print("Project:", project.name)

print("Direct dependencies:", get_names(direct_dependencies))

print("Indirect dependencies:", get_names(indirect_dependencies))

print("All dependencies:", get_names(all_dependencies))

print(
    "Dependency licenses:",
    get_names(project.hasDependencyLicense)
)

print(
    "Project types:",
    get_names(project.is_a)
)

print(
    "Review required:",
    onto.ReviewRequiredProject in project.is_a
)

print("=========================================")

