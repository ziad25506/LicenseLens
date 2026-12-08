# LicenseLens

**Ontology-Based Software License and Dependency Analyzer**

LicenseLens is an academic web application prototype that analyzes software packages, their declared licenses, and dependency relationships. It uses an OWL ontology and the HermiT reasoner to infer dependency and license information and flag projects that meet the ontology's current review-trigger rules.

> **Important:** LicenseLens is a decision-support prototype, not a legal compliance certificate or legal advice. `REVIEW_REQUIRED` means the current ontology rules identified a case for human review. `NO_REVIEW_TRIGGER_FOUND` means no configured trigger was found in the supplied data; it does not guarantee legal compliance.

## What it does

- Accepts a project name and manually entered package information.
- Records package versions and supported license identifiers.
- Represents projects, packages, licenses, and relationships in an OWL ontology.
- Uses Owlready2 to load and work with the ontology from Python.
- Runs the HermiT reasoner to infer dependency and classification information.
- Displays direct dependencies, indirect dependencies, all dependencies, detected licenses, classification, and review status.
- Stores analysis reports in a local SQLite database.

## Current scope and limitations

- The current Python license resolver supports **MIT** and **GPL-3.0** (including the aliases implemented in `resolve_license`).
- Package and dependency information is entered by the user. The current prototype does not automatically parse `package.json`, `requirements.txt`, lockfiles, or remote repositories.
- The review decision follows the axioms and classes currently defined in `ontology/LicenseLens.owl`.
- A GPL-3.0 dependency is treated as a review trigger by the current prototype rules. This is a conservative flag for further assessment, not a conclusion that a project is automatically incompatible or must always be relicensed.
- The project is intended as an academic prototype and local demonstration.

## Technology stack

- Python
- Flask
- Owlready2
- OWL ontology (`.owl`)
- HermiT reasoner
- Java (the development environment was tested with OpenJDK 17)
- SQLite
- HTML, CSS, JavaScript

## Project structure

```text
LicenseLens/
├── ontology/
│   └── LicenseLens.owl
├── templates/
│   └── index.html
├── static/
│   ├── css/
│   │   └── style.css
│   └── js/
│       └── app.js
├── app.py
├── test_reasoner.py
├── requirements.txt
├── .gitignore
└── README.md
```

The `reports.db` file is generated locally by the application and should not be committed.

## Requirements

- Windows, macOS, or Linux
- Python 3.12 (the development environment used for this prototype)
- Java installed and available on `PATH` (`java -version` should work). The development environment was tested with OpenJDK 17.
- Python packages listed in `requirements.txt`

Check Java:

```bash
java -version
```

## Run locally on Windows PowerShell

Open PowerShell in the project directory.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
python app.py
```

Then open:

```text
http://127.0.0.1:5000/
```

The health endpoint is:

```text
http://127.0.0.1:5000/api/health
```

The reports endpoint is:

```text
http://127.0.0.1:5000/api/reports
```

## API overview

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/` | Serves the web interface |
| GET | `/api/health` | Reports application and ontology status |
| POST | `/api/analyze` | Validates input, runs ontology reasoning, and returns an analysis |
| GET | `/api/reports` | Returns saved analysis reports |

### Example analysis request

The exact field names expected by the current backend are:

```json
{
  "project_name": "ExampleProject",
  "packages": [
    {
      "name": "PackageA",
      "version": "1.0.0",
      "license": "MIT",
      "dependencies": ["PackageB"]
    },
    {
      "name": "PackageB",
      "version": "2.0.0",
      "license": "GPL-3.0",
      "dependencies": []
    }
  ],
  "project_dependencies": ["PackageA"]
}
```

The response includes:

- `direct_dependencies`
- `indirect_dependencies`
- `all_dependencies`
- `detected_licenses`
- `classification`
- `review_required`
- `status`

## Run the reasoner test

If `test_reasoner.py` is included in the repository:

```powershell
python test_reasoner.py
```

## Before publishing

1. Confirm that `app.py` initializes the reports database on startup.
2. Confirm that a successful analysis is saved before the API returns its response.
3. Run both a review-triggering test and a no-trigger test.
4. Confirm the OWL axioms in Protégé match the behavior described in this README.
5. Do not commit `.venv/`, `reports.db`, secrets, API keys, or private data.
6. Add screenshots of the interface to the repository if the team wants a visual project preview.

## Academic project note

LicenseLens demonstrates how an OWL ontology and a description-logic reasoner can be integrated into a web application to support software license review. Its conclusions are limited to the supplied package data, the currently supported licenses, and the ontology rules implemented in this version.
