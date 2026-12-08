
document.addEventListener("DOMContentLoaded", () => {
    // ==============================
    // 1. DOM ELEMENTS
    // ==============================

    const analysisForm = document.getElementById("analysisForm");
    const projectNameInput = document.getElementById("projectName");
    const packagesContainer = document.getElementById("packagesContainer");
    const addPackageBtn = document.getElementById("addPackageBtn");
    const projectDependenciesInput = document.getElementById("projectDependencies");
    const analyzeBtn = document.getElementById("analyzeBtn");
    const resultsSection = document.getElementById("results");
    const resultContent = document.getElementById("resultContent");

    let isAnalyzing = false;

    // ==============================
    // 2. PACKAGE MANAGEMENT
    // ==============================

    function getPackageCards() {
        return packagesContainer
            ? [...packagesContainer.querySelectorAll("[data-package]")]
            : [];
    }

    function updatePackageNumbers() {
        getPackageCards().forEach((card, index) => {
            const heading = card.querySelector(
                "[data-package-title], .package-title, h3"
            );

            if (heading && /Package Details/i.test(heading.textContent)) {
                heading.textContent =
                    `${String(index + 1).padStart(2, "0")} Package Details`;
            }
        });
    }

    function resetPackageCard(card) {
        card.querySelectorAll("input, textarea").forEach(input => {
            input.value = "";
        });

        card.querySelectorAll("select").forEach(select => {
            select.selectedIndex = 0;
        });
    }

    function addPackage() {
        const cards = getPackageCards();

        if (!cards.length) {
            alert("No package template found.");
            return;
        }

        const newCard = cards[0].cloneNode(true);

        // Avoid duplicate HTML IDs
        const elements = [newCard, ...newCard.querySelectorAll("[id]")];
        const idMap = new Map();

        elements.forEach(element => {
            if (element.id) {
                const oldId = element.id;
                const newId = `${oldId}_${Date.now()}`;
                idMap.set(oldId, newId);
                element.id = newId;
            }
        });

        newCard.querySelectorAll("label[for]").forEach(label => {
            const newId = idMap.get(label.htmlFor);
            if (newId) label.htmlFor = newId;
        });

        resetPackageCard(newCard);

        newCard.setAttribute("data-package", "");

        packagesContainer.appendChild(newCard);

        updatePackageNumbers();
    }

    if (addPackageBtn) {
        addPackageBtn.addEventListener("click", event => {
            event.preventDefault();
            addPackage();
        });
    }

    // Remove package using event delegation
    if (packagesContainer) {
        packagesContainer.addEventListener("click", event => {
            const removeBtn = event.target.closest(".remove-package");

            if (!removeBtn) return;

            event.preventDefault();

            const cards = getPackageCards();

            if (cards.length <= 1) {
                alert("At least one package is required.");
                return;
            }

            const card = removeBtn.closest("[data-package]");

            if (card) {
                card.remove();
                updatePackageNumbers();
            }
        });
    }

    // ==============================
    // 3. READ PROJECT DATA
    // ==============================

    function parseDependencies(value) {
        return value
            .split(",")
            .map(item => item.trim())
            .filter(Boolean);
    }

    function getPackageData() {
        const cards = getPackageCards();

        return cards.map(card => ({
            name: card.querySelector(".package-name")?.value.trim() || "",
            version: card.querySelector(".package-version")?.value.trim() || "unknown",
            license: card.querySelector(".package-license")?.value.trim() || "",
            dependencies: parseDependencies(
                card.querySelector(".package-dependencies")?.value || ""
            )
        }));
    }

    function validateProjectData(projectName, packages, projectDependencies) {
        if (!projectName) {
            throw new Error("Please enter a project name.");
        }

        if (!packages.length) {
            throw new Error("Please add at least one package.");
        }

        const names = new Set();

        for (const pkg of packages) {
            if (!pkg.name) {
                throw new Error("Every package must have a name.");
            }

            if (names.has(pkg.name)) {
                throw new Error(`Duplicate package name: ${pkg.name}`);
            }

            names.add(pkg.name);

            if (!pkg.license) {
                throw new Error(`Please select a license for ${pkg.name}.`);
            }
        }

        for (const pkg of packages) {
            for (const dependency of pkg.dependencies) {
                if (!names.has(dependency)) {
                    throw new Error(
                        `Unknown dependency "${dependency}" in ${pkg.name}.`
                    );
                }
            }
        }

        for (const dependency of projectDependencies) {
            if (!names.has(dependency)) {
                throw new Error(
                    `Unknown project dependency: ${dependency}`
                );
            }
        }
    }

    // ==============================
    // 4. RENDER ANALYSIS RESULTS
    // ==============================

    function createResultSection(title, items) {
        const section = document.createElement("div");
        section.className = "result-card";

        const heading = document.createElement("h3");
        heading.textContent = title;

        const list = document.createElement("ul");

        if (!items || items.length === 0) {
            const item = document.createElement("li");
            item.textContent = "None";
            list.appendChild(item);
        } else {
            items.forEach(value => {
                const item = document.createElement("li");
                item.textContent = value;
                list.appendChild(item);
            });
        }

        section.append(heading, list);

        return section;
    }

    function renderResults(data) {
        if (!resultsSection || !resultContent) {
            console.error("Results containers not found in HTML.");
            return;
        }

        resultContent.replaceChildren();

        // Project title
        const title = document.createElement("h2");
        title.textContent = `Analysis: ${data.project}`;

        resultContent.appendChild(title);

        // Risk status
        const status = document.createElement("div");

        status.className = data.review_required
            ? "risk-banner risk-banner-warning"
            : "risk-banner risk-banner-safe";

        status.textContent = data.review_required
            ? "REVIEW REQUIRED — License compatibility needs attention."
            : "SAFE — No review trigger detected.";

        resultContent.appendChild(status);

        // Dependency information
        resultContent.appendChild(
            createResultSection(
                "Direct Dependencies",
                data.direct_dependencies
            )
        );

        resultContent.appendChild(
            createResultSection(
                "Indirect Dependencies",
                data.indirect_dependencies
            )
        );

        resultContent.appendChild(
            createResultSection(
                "All Dependencies",
                data.all_dependencies
            )
        );

        // Detected licenses
        resultContent.appendChild(
            createResultSection(
                "Detected Licenses",
                data.detected_licenses
            )
        );

        // Ontology classification
        resultContent.appendChild(
            createResultSection(
                "Project Classification",
                data.classification
            )
        );

        const statusText = document.createElement("p");
        statusText.textContent = `System Status: ${data.status}`;

        resultContent.appendChild(statusText);

        resultsSection.hidden = false;
        resultsSection.style.display = "block";

        resultsSection.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    // ==============================
    // 5. CONNECT TO FLASK API
    // ==============================

    async function analyzeProject() {
        if (isAnalyzing) return;

        try {
            const projectName = projectNameInput?.value.trim() || "";

            const packages = getPackageData();

            const projectDependencies = parseDependencies(
                projectDependenciesInput?.value || ""
            );

            validateProjectData(
                projectName,
                packages,
                projectDependencies
            );

            isAnalyzing = true;

            if (analyzeBtn) {
                analyzeBtn.disabled = true;
                analyzeBtn.textContent = "Analyzing...";
            }

            const response = await fetch("/api/analyze", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    project_name: projectName,
                    packages: packages,
                    project_dependencies: projectDependencies
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || data.details || "Analysis failed."
                );
            }

            renderResults(data);

            console.log("LicenseLens Analysis:", data);

        } catch (error) {
            console.error("Analysis error:", error);
            alert(error.message);

        } finally {
            isAnalyzing = false;

            if (analyzeBtn) {
                analyzeBtn.disabled = false;
                analyzeBtn.textContent = "Analyze Project →";
            }
        }
    }

    // ==============================
    // 6. FORM EVENTS
    // ==============================

    if (analysisForm) {
        analysisForm.addEventListener("submit", event => {
            event.preventDefault();
            analyzeProject();
        });
    } else if (analyzeBtn) {
        analyzeBtn.addEventListener("click", event => {
            event.preventDefault();
            analyzeProject();
        });
    }

    // ==============================
    // 7. CHECK ENGINE STATUS
    // ==============================

    async function checkEngine() {
        try {
            const response = await fetch("/api/health");

            if (!response.ok) {
                throw new Error("Engine unavailable");
            }

            const data = await response.json();

            console.log("LicenseLens Engine:", data);

        } catch (error) {
            console.error("Engine health check failed:", error);
        }
    }

    // ==============================
    // 8. ANALYSIS REPORTS
    // ==============================

    const reportsNavLink = [...document.querySelectorAll(".sidebar a")]
        .find(link => link.textContent.trim().includes("Analysis Reports"));

    const mainContent = document.querySelector(".main-content");

    let reportsPage = null;
    let reportsViewActive = false;
    let previousSectionStates = new Map();

    const originalViewSelectors = [
        ".welcome-section",
        ".stats-grid",
        ".analyzer-panel",
        ".results-panel",
        ".footer"
    ];

    // ==============================
    // 9. REPORTS PAGE STYLES
    // ==============================

    function injectReportsStyles() {
        if (document.getElementById("licenseLensReportsStyles")) return;

        const style = document.createElement("style");
        style.id = "licenseLensReportsStyles";

        style.textContent = `
            #reportsPage {
                width: 100%;
                box-sizing: border-box;
                padding: 28px;
                margin-top: 8px;
                background: #ffffff;
                border: 1px solid #e3eaf5;
                border-radius: 18px;
                box-shadow: 0 8px 24px rgba(20, 42, 82, 0.05);
                color: #14213d;
            }

            #reportsPage * {
                box-sizing: border-box;
            }

            .reports-page-header {
                display: flex;
                align-items: flex-start;
                justify-content: space-between;
                gap: 18px;
                margin-bottom: 26px;
            }

            .reports-eyebrow {
                margin: 0 0 8px;
                color: #3569d4;
                font-size: 11px;
                font-weight: 800;
                letter-spacing: 1.5px;
                text-transform: uppercase;
            }

            .reports-page-header h1 {
                margin: 0 0 8px;
                color: #14213d;
                font-size: clamp(24px, 3vw, 32px);
                line-height: 1.2;
            }

            .reports-subtitle {
                margin: 0;
                color: #758198;
                font-size: 14px;
            }

            .reports-refresh-btn,
            .report-view-btn {
                border: 0;
                border-radius: 9px;
                padding: 10px 16px;
                background: #2859c5;
                color: #ffffff;
                font: inherit;
                font-size: 13px;
                font-weight: 700;
                cursor: pointer;
                transition: background 0.2s ease, transform 0.2s ease;
            }

            .reports-refresh-btn:hover,
            .report-view-btn:hover {
                background: #1d459f;
                transform: translateY(-1px);
            }

            .reports-refresh-btn:disabled {
                cursor: wait;
                opacity: 0.65;
                transform: none;
            }

            .reports-summary-grid {
                display: grid;
                grid-template-columns: repeat(3, minmax(0, 1fr));
                gap: 16px;
                margin-bottom: 28px;
            }

            .reports-summary-card {
                min-height: 118px;
                padding: 20px;
                border: 1px solid #e6ebf4;
                border-radius: 14px;
                background: #fbfcff;
            }

            .reports-summary-label {
                display: block;
                margin-bottom: 12px;
                color: #78849a;
                font-size: 13px;
            }

            .reports-summary-value {
                display: block;
                color: #14213d;
                font-size: 30px;
                font-weight: 800;
                line-height: 1;
            }

            .reports-summary-card.safe .reports-summary-value {
                color: #0b9b68;
            }

            .reports-summary-card.review .reports-summary-value {
                color: #d97706;
            }

            .reports-table-section {
                overflow: hidden;
                border: 1px solid #e6ebf4;
                border-radius: 14px;
                background: #ffffff;
            }

            .reports-table-heading {
                padding: 18px 20px;
                border-bottom: 1px solid #e9edf4;
            }

            .reports-table-heading h2 {
                margin: 0;
                color: #172642;
                font-size: 17px;
            }

            .reports-table-wrap {
                width: 100%;
                overflow-x: auto;
            }

            #reportsTable {
                width: 100%;
                border-collapse: collapse;
                text-align: left;
                min-width: 650px;
            }

            #reportsTable th,
            #reportsTable td {
                padding: 15px 20px;
                border-bottom: 1px solid #edf0f5;
                font-size: 13px;
                vertical-align: middle;
            }

            #reportsTable th {
                background: #f8faff;
                color: #758198;
                font-size: 11px;
                font-weight: 800;
                letter-spacing: 0.5px;
                text-transform: uppercase;
            }

            #reportsTable td {
                color: #33415c;
            }

            #reportsTable tbody tr:last-child td {
                border-bottom: 0;
            }

            .report-project-name {
                color: #172642;
                font-weight: 700;
            }

            .report-status {
                display: inline-flex;
                align-items: center;
                border-radius: 999px;
                padding: 6px 10px;
                font-size: 11px;
                font-weight: 800;
                white-space: nowrap;
            }

            .report-status.safe {
                background: #e7f8ef;
                color: #078454;
            }

            .report-status.review {
                background: #fff4df;
                color: #b66a00;
            }

            .report-view-btn {
                padding: 8px 12px;
                font-size: 12px;
                white-space: nowrap;
            }

            .reports-message {
                padding: 24px 20px;
                color: #78849a;
                text-align: center;
                font-size: 14px;
            }

            .reports-error {
                margin-bottom: 18px;
                padding: 13px 16px;
                border: 1px solid #fecaca;
                border-radius: 10px;
                background: #fff1f2;
                color: #b42318;
                font-size: 13px;
            }

            .report-details-panel {
                margin-top: 24px;
                padding: 22px;
                border: 1px solid #e6ebf4;
                border-radius: 14px;
                background: #fbfcff;
            }

            .report-details-header {
                display: flex;
                align-items: flex-start;
                justify-content: space-between;
                gap: 12px;
                margin-bottom: 18px;
            }

            .report-details-header h2 {
                margin: 0 0 6px;
                color: #172642;
                font-size: 19px;
            }

            .report-details-meta {
                margin: 0;
                color: #78849a;
                font-size: 12px;
            }

            .report-details-close {
                border: 1px solid #dce4f0;
                border-radius: 8px;
                padding: 7px 11px;
                background: #ffffff;
                color: #4c5b75;
                font: inherit;
                font-size: 12px;
                cursor: pointer;
            }

            .report-details-status {
                margin-bottom: 18px;
                padding: 13px 15px;
                border-radius: 10px;
                font-size: 13px;
                font-weight: 700;
            }

            .report-details-status.safe {
                background: #e7f8ef;
                color: #078454;
            }

            .report-details-status.review {
                background: #fff4df;
                color: #b66a00;
            }

            .report-details-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 14px;
            }

            .report-detail-card {
                min-width: 0;
                padding: 16px;
                border: 1px solid #e7ecf4;
                border-radius: 11px;
                background: #ffffff;
            }

            .report-detail-card h3 {
                margin: 0 0 12px;
                color: #1c2c4a;
                font-size: 13px;
            }

            .report-detail-list {
                display: flex;
                flex-wrap: wrap;
                gap: 7px;
                margin: 0;
                padding: 0;
                list-style: none;
            }

            .report-detail-list li {
                max-width: 100%;
                overflow-wrap: anywhere;
                padding: 7px 10px;
                border-radius: 7px;
                background: #f2f5fa;
                color: #4b5a74;
                font-size: 12px;
            }

            @media (max-width: 760px) {
                #reportsPage {
                    padding: 18px;
                }

                .reports-page-header {
                    flex-direction: column;
                }

                .reports-summary-grid {
                    grid-template-columns: 1fr;
                }

                .report-details-grid {
                    grid-template-columns: 1fr;
                }
            }
        `;

        document.head.appendChild(style);
    }

    // ==============================
    // 10. CREATE REPORTS PAGE
    // ==============================

    function createReportsPage() {
        if (reportsPage) return reportsPage;

        if (!mainContent) {
            console.error("Main content container not found. Cannot display reports.");
            return null;
        }

        injectReportsStyles();

        reportsPage = document.createElement("section");
        reportsPage.id = "reportsPage";
        reportsPage.hidden = true;

        reportsPage.innerHTML = `
            <div class="reports-page-header">
                <div>
                    <p class="reports-eyebrow">Analysis History</p>
                    <h1>Analysis Reports</h1>
                    <p class="reports-subtitle">
                        Review and inspect previously saved LicenseLens analyses.
                    </p>
                </div>

                <button
                    type="button"
                    class="reports-refresh-btn"
                    id="refreshReportsBtn"
                >
                    Refresh Reports
                </button>
            </div>

            <div class="reports-summary-grid">
                <article class="reports-summary-card">
                    <span class="reports-summary-label">Total Reports</span>
                    <strong class="reports-summary-value" id="totalReportsCount">—</strong>
                </article>

                <article class="reports-summary-card safe">
                    <span class="reports-summary-label">Safe Projects</span>
                    <strong class="reports-summary-value" id="safeReportsCount">—</strong>
                </article>

                <article class="reports-summary-card review">
                    <span class="reports-summary-label">Review Required</span>
                    <strong class="reports-summary-value" id="reviewReportsCount">—</strong>
                </article>
            </div>

            <div id="reportsError" class="reports-error" role="alert" hidden></div>

            <section class="reports-table-section">
                <div class="reports-table-heading">
                    <h2>Reports History</h2>
                </div>

                <div class="reports-table-wrap">
                    <table id="reportsTable">
                        <thead>
                            <tr>
                                <th>Report ID</th>
                                <th>Project</th>
                                <th>Created At</th>
                                <th>Status</th>
                                <th>Action</th>
                            </tr>
                        </thead>

                        <tbody id="reportsTableBody">
                            <tr>
                                <td colspan="5" class="reports-message">
                                    Loading reports...
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </section>

            <section
                id="reportDetailsPanel"
                class="report-details-panel"
                aria-live="polite"
                hidden
            ></section>
        `;

        mainContent.appendChild(reportsPage);

        document.getElementById("refreshReportsBtn")
            .addEventListener("click", loadReports);

        return reportsPage;
    }

    // ==============================
    // 11. SHOW AND HIDE MAIN CONTENT
    // ==============================

    function getOriginalViewElements() {
        return originalViewSelectors
            .flatMap(selector => [...document.querySelectorAll(selector)])
            .filter((element, index, array) => array.indexOf(element) === index);
    }

    function hideOriginalView() {
        previousSectionStates.clear();

        getOriginalViewElements().forEach(element => {
            previousSectionStates.set(element, element.hidden);
            element.hidden = true;
        });
    }

    function restoreOriginalView() {
        previousSectionStates.forEach((wasHidden, element) => {
            element.hidden = wasHidden;
        });

        previousSectionStates.clear();
    }

    // ==============================
    // 12. REPORT HELPERS
    // ==============================

    function formatReportDate(value) {
        if (!value) return "—";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return value;
        }

        return date.toLocaleString(undefined, {
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    function reportNeedsReview(report) {
        if (typeof report.review_required === "boolean") {
            return report.review_required;
        }

        return Boolean(report.result?.review_required);
    }

    function createReportStatus(report) {
        const needsReview = reportNeedsReview(report);
        const badge = document.createElement("span");

        badge.className = `report-status ${needsReview ? "review" : "safe"}`;
        badge.textContent = needsReview ? "REVIEW REQUIRED" : "SAFE";

        return badge;
    }

    // ==============================
    // 13. RENDER REPORTS TABLE
    // ==============================

    function renderReportsTable(reports) {
        const tableBody = document.getElementById("reportsTableBody");

        if (!tableBody) return;

        tableBody.replaceChildren();

        if (!reports.length) {
            const row = document.createElement("tr");
            const cell = document.createElement("td");

            cell.colSpan = 5;
            cell.className = "reports-message";
            cell.textContent =
                "No reports found yet. Run a project analysis to create your first report.";

            row.appendChild(cell);
            tableBody.appendChild(row);

            return;
        }

        reports.forEach(report => {
            const row = document.createElement("tr");

            const idCell = document.createElement("td");
            idCell.textContent = `#${report.id ?? "—"}`;

            const projectCell = document.createElement("td");
            projectCell.className = "report-project-name";
            projectCell.textContent = report.project || "Unnamed Project";

            const dateCell = document.createElement("td");
            dateCell.textContent = formatReportDate(report.created_at);

            const statusCell = document.createElement("td");
            statusCell.appendChild(createReportStatus(report));

            const actionCell = document.createElement("td");
            const viewButton = document.createElement("button");

            viewButton.type = "button";
            viewButton.className = "report-view-btn";
            viewButton.textContent = "View Details";

            viewButton.addEventListener("click", () => {
                renderReportDetails(report);
            });

            actionCell.appendChild(viewButton);

            row.append(
                idCell,
                projectCell,
                dateCell,
                statusCell,
                actionCell
            );

            tableBody.appendChild(row);
        });
    }

    // ==============================
    // 14. REPORT DETAILS
    // ==============================

    function createReportDetailCard(title, values) {
        const card = document.createElement("article");
        card.className = "report-detail-card";

        const heading = document.createElement("h3");
        heading.textContent = title;

        const list = document.createElement("ul");
        list.className = "report-detail-list";

        const items = Array.isArray(values) ? values : [];

        if (!items.length) {
            const item = document.createElement("li");
            item.textContent = "None";
            list.appendChild(item);
        } else {
            items.forEach(value => {
                const item = document.createElement("li");
                item.textContent = String(value);
                list.appendChild(item);
            });
        }

        card.append(heading, list);

        return card;
    }

    function renderReportDetails(report) {
        const detailsPanel = document.getElementById("reportDetailsPanel");

        if (!detailsPanel) return;

        const result = report.result || {};
        const needsReview = reportNeedsReview(report);

        detailsPanel.replaceChildren();

        const header = document.createElement("div");
        header.className = "report-details-header";

        const headingGroup = document.createElement("div");

        const title = document.createElement("h2");
        title.textContent =
            report.project || result.project || "Analysis Details";

        const meta = document.createElement("p");
        meta.className = "report-details-meta";

        meta.textContent =
            `Report #${report.id ?? "—"} · ${formatReportDate(report.created_at)}`;

        headingGroup.append(title, meta);

        const closeButton = document.createElement("button");

        closeButton.type = "button";
        closeButton.className = "report-details-close";
        closeButton.textContent = "Close";

        closeButton.addEventListener("click", () => {
            detailsPanel.hidden = true;
        });

        header.append(headingGroup, closeButton);

        const status = document.createElement("div");

        status.className =
            `report-details-status ${needsReview ? "review" : "safe"}`;

        status.textContent = needsReview
            ? "REVIEW REQUIRED — License compatibility needs attention."
            : "SAFE — No review trigger detected.";

        const grid = document.createElement("div");
        grid.className = "report-details-grid";

        grid.append(
            createReportDetailCard(
                "Direct Dependencies",
                result.direct_dependencies
            ),

            createReportDetailCard(
                "Indirect Dependencies",
                result.indirect_dependencies
            ),

            createReportDetailCard(
                "All Dependencies",
                result.all_dependencies
            ),

            createReportDetailCard(
                "Detected Licenses",
                result.detected_licenses
            ),

            createReportDetailCard(
                "Project Classification",
                result.classification
            )
        );

        detailsPanel.append(header, status, grid);

        detailsPanel.hidden = false;

        detailsPanel.scrollIntoView({
            behavior: "smooth",
            block: "nearest"
        });
    }

    // ==============================
    // 15. LOAD REPORTS FROM FLASK API
    // ==============================

    async function loadReports() {
        const page = createReportsPage();

        if (!page) return;

        const refreshButton =
            document.getElementById("refreshReportsBtn");

        const errorBox =
            document.getElementById("reportsError");

        const tableBody =
            document.getElementById("reportsTableBody");

        if (refreshButton) {
            refreshButton.disabled = true;
            refreshButton.textContent = "Loading...";
        }

        if (errorBox) {
            errorBox.hidden = true;
            errorBox.textContent = "";
        }

        if (tableBody) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="5" class="reports-message">
                        Loading reports...
                    </td>
                </tr>
            `;
        }

        try {
            const response = await fetch("/api/reports", {
                method: "GET",
                headers: {
                    "Accept": "application/json"
                }
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || "Could not load analysis reports."
                );
            }

            if (!Array.isArray(data)) {
                throw new Error(
                    "The reports API returned an unexpected response."
                );
            }

            // Calculate statistics
            const total = data.length;

            const reviewCount = data.filter(
                reportNeedsReview
            ).length;

            const safeCount = total - reviewCount;

            // Update dashboard counters
            document.getElementById("totalReportsCount").textContent = total;

            document.getElementById("safeReportsCount").textContent =
                safeCount;

            document.getElementById("reviewReportsCount").textContent =
                reviewCount;

            // Render reports table
            renderReportsTable(data);

        } catch (error) {
            console.error(
                "Failed to load analysis reports:",
                error
            );

            if (errorBox) {
                errorBox.textContent =
                    error.message || "Failed to load reports.";

                errorBox.hidden = false;
            }

            if (tableBody) {
                tableBody.replaceChildren();

                const row = document.createElement("tr");
                const cell = document.createElement("td");

                cell.colSpan = 5;
                cell.className = "reports-message";

                cell.textContent =
                    "Reports could not be loaded. Check that the Flask server is running.";

                row.appendChild(cell);
                tableBody.appendChild(row);
            }

        } finally {
            if (refreshButton) {
                refreshButton.disabled = false;
                refreshButton.textContent = "Refresh Reports";
            }
        }
    }

    // ==============================
    // 16. REPORTS PAGE NAVIGATION
    // ==============================

    function showReportsPage() {
        const page = createReportsPage();

        if (!page) return;

        if (!reportsViewActive) {
            hideOriginalView();
            reportsViewActive = true;
        }

        page.hidden = false;

        loadReports();
    }

    function hideReportsPage() {
        if (!reportsPage || !reportsViewActive) return;

        reportsPage.hidden = true;

        restoreOriginalView();

        reportsViewActive = false;
    }

    function initializeReportsNavigation() {
        if (reportsNavLink) {
            reportsNavLink.setAttribute("href", "#reports");

            reportsNavLink.addEventListener("click", event => {
                event.preventDefault();

                if (window.location.hash === "#reports") {
                    showReportsPage();
                } else {
                    window.location.hash = "reports";
                }
            });

        } else {
            console.warn(
                "Analysis Reports navigation link was not found."
            );
        }

        window.addEventListener("hashchange", () => {
            if (window.location.hash === "#reports") {
                showReportsPage();
            } else {
                hideReportsPage();
            }
        });

        if (window.location.hash === "#reports") {
            showReportsPage();
        }
    }

    // ==============================
    // 17. INITIAL SETUP
    // ==============================

    updatePackageNumbers();

    initializeReportsNavigation();

    checkEngine();

    console.log(
        "LicenseLens JavaScript initialized successfully."
    );

});
