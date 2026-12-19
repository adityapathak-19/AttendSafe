
/* ==========================================
   ATTENDSAFE 2.0
   Complete Dashboard + Persistent Storage
========================================== */

// ELEMENTS
const subjectForm = document.getElementById("subjectForm");
const subjectNameInput = document.getElementById("subjectName");
const attendanceModeInput = document.getElementById("attendanceMode");
const attendedInput = document.getElementById("attended");
const totalInput = document.getElementById("total");
const requiredInput = document.getElementById("required");
const manualFields = document.getElementById("manualFields");
const errorMessage = document.getElementById("errorMessage");

const subjectsList = document.getElementById("subjectsList");
const overallAttendance = document.getElementById("overallAttendance");
const overallProgress = document.getElementById("overallProgress");
const totalClassesElement = document.getElementById("totalClasses");
const presentClassesElement = document.getElementById("presentClasses");
const totalSubjectsElement = document.getElementById("totalSubjects");
const recentActivity = document.getElementById("recentActivity");
const weeklyChart = document.getElementById("weeklyChart");


// ==========================================
// 1. PERMANENT STORAGE
// ==========================================

const STORAGE_KEY = "attendsafe_subjects_v1";

function loadSubjects() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);

        if (!saved) return [];

        const data = JSON.parse(saved);

        if (!Array.isArray(data)) return [];

        return data.filter(subject =>
            subject &&
            Number.isInteger(subject.id) &&
            typeof subject.name === "string" &&
            ["manual", "daily"].includes(subject.mode) &&
            Number.isFinite(subject.required) &&
            subject.required > 0 &&
            subject.required <= 100 &&
            Number.isInteger(subject.attended) &&
            Number.isInteger(subject.total) &&
            subject.attended >= 0 &&
            subject.total >= 0 &&
            subject.attended <= subject.total &&
            Array.isArray(subject.records) &&
            subject.records.every(record =>
                record &&
                /^\d{4}-\d{2}-\d{2}$/.test(record.date) &&
                ["Present", "Absent"].includes(record.status)
            )
        );

    } catch (error) {
        console.error("Loading error:", error);
        return [];
    }
}

let subjects = loadSubjects();

let nextSubjectId = subjects.reduce(
    (highest, subject) => Math.max(highest, subject.id),
    0
) + 1;

function saveSubjects() {
    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(subjects)
        );
    } catch (error) {
        console.error("Saving error:", error);
        alert("Unable to save data. Check browser storage.");
    }
}


// ==========================================
// 2. HELPER FUNCTIONS
// ==========================================

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function getTodayDate() {
    const today = new Date();

    return [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, "0"),
        String(today.getDate()).padStart(2, "0")
    ].join("-");
}

function getAttendance(subject) {
    if (subject.mode === "daily") {
        const total = subject.records.length;

        const attended = subject.records.filter(
            record => record.status === "Present"
        ).length;

        return { attended, total };
    }

    return {
        attended: subject.attended,
        total: subject.total
    };
}

function getPercentage(attended, total) {
    return total === 0 ? 0 : attended / total * 100;
}

function getSafeAbsences(attended, total, required) {
    if (total === 0 || getPercentage(attended, total) < required) {
        return 0;
    }

    return Math.max(
        0,
        Math.floor(100 * attended / required - total + 1e-10)
    );
}

function getRecoveryClasses(attended, total, required) {
    if (total === 0 || getPercentage(attended, total) >= required) {
        return 0;
    }

    if (required === 100) return Infinity;

    return Math.ceil(
        (required * total - 100 * attended) / (100 - required)
    );
}

function getStatus(percentage, total, required) {
    if (total === 0) {
        return {
            label: "No classes recorded",
            className: "borderline",
            color: "#9aa39d"
        };
    }

    if (percentage < required) {
        return {
            label: "Below Requirement",
            className: "danger",
            color: "#d34b4b"
        };
    }

    if (percentage < required + 5) {
        return {
            label: "Borderline",
            className: "borderline",
            color: "#c18b26"
        };
    }

    return {
        label: "Safe",
        className: "safe",
        color: "#16834a"
    };
}


// ==========================================
// 3. FORM MODE
// ==========================================

function updateFormMode() {
    manualFields.style.display =
        attendanceModeInput.value === "manual" ? "grid" : "none";
}

attendanceModeInput.addEventListener("change", updateFormMode);


// ==========================================
// 4. ADD SUBJECT
// ==========================================

subjectForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const name = subjectNameInput.value.trim();
    const mode = attendanceModeInput.value;
    const attended = Number(attendedInput.value);
    const total = Number(totalInput.value);
    const required = Number(requiredInput.value);

    errorMessage.textContent = "";

    if (!name) {
        errorMessage.textContent = "Enter a subject name.";
        return;
    }

    if (subjects.some(s => s.name.toLowerCase() === name.toLowerCase())) {
        errorMessage.textContent = "Subject already exists.";
        return;
    }

    if (!Number.isFinite(required) || required <= 0 || required > 100) {
        errorMessage.textContent = "Required attendance must be between 1 and 100.";
        return;
    }

    if (mode === "manual") {
        if (
            attendedInput.value.trim() === "" ||
            totalInput.value.trim() === "" ||
            !Number.isInteger(attended) ||
            !Number.isInteger(total) ||
            attended < 0 ||
            total < 0 ||
            attended > total
        ) {
            errorMessage.textContent = "Enter valid attendance numbers.";
            return;
        }
    }

    subjects.push({
        id: nextSubjectId++,
        name,
        mode,
        attended: mode === "manual" ? attended : 0,
        total: mode === "manual" ? total : 0,
        required,
        records: []
    });

    saveSubjects();

    subjectForm.reset();
    attendanceModeInput.value = "manual";
    attendedInput.value = 0;
    totalInput.value = 0;
    requiredInput.value = 75;

    updateFormMode();
    renderDashboard();
});


// ==========================================
// 5. SUBJECT HISTORY
// ==========================================

function renderSubjectHistory(subject) {
    if (subject.records.length === 0) {
        return `<p class="no-history">No classes recorded yet.</p>`;
    }

    return [...subject.records].slice(-5).reverse().map(record => {
        const cls = record.status === "Present" ? "present" : "absent";

        return `
            <div class="history-item">
                <span>${record.date}</span>
                <span class="history-status ${cls}">
                    ${record.status}
                </span>
            </div>
        `;
    }).join("");
}


// ==========================================
// 6. DISPLAY SUBJECTS
// ==========================================

function renderSubjects() {
    if (subjects.length === 0) {
        subjectsList.innerHTML = `
            <div class="empty-state">
                <h3>No subjects added</h3>
                <p>Add your first subject to see attendance.</p>
            </div>
        `;
        return;
    }

    subjectsList.innerHTML = subjects.map(subject => {
        const attendance = getAttendance(subject);
        const { attended, total } = attendance;

        const percentage = getPercentage(attended, total);
        const status = getStatus(percentage, total, subject.required);

        const safe = getSafeAbsences(attended, total, subject.required);
        const recovery = getRecoveryClasses(attended, total, subject.required);

        let advice = "Record your first class.";

        if (total > 0 && percentage >= subject.required) {
            advice = `You can miss ${safe} more class(es).`;
        } else if (total > 0 && recovery === Infinity) {
            advice = "Reaching 100% is impossible after an absence.";
        } else if (total > 0) {
            advice = `Attend the next ${recovery} consecutive classes.`;
        }

        const dailyTracker = subject.mode === "daily" ? `
            <div class="daily-tracker">
                <label for="date-${subject.id}">Record a class</label>

                <input
                    type="date"
                    id="date-${subject.id}"
                    value="${getTodayDate()}"
                    max="${getTodayDate()}"
                >

                <div class="attendance-actions">
                    <button type="button"
                        class="present-button"
                        data-action="present"
                        data-id="${subject.id}">
                        Present
                    </button>

                    <button type="button"
                        class="absent-button"
                        data-action="absent"
                        data-id="${subject.id}">
                        Absent
                    </button>
                </div>

                <div class="history-section">
                    <h4>Recent Records</h4>
                    ${renderSubjectHistory(subject)}
                </div>
            </div>
        ` : "";

        return `
            <article class="subject-card">
                <h3>${escapeHTML(subject.name)}</h3>

                <p class="subject-meta">
                    ${attended} attended out of ${total} classes
                </p>

                <div class="subject-percentage">
                    ${percentage.toFixed(1)}%
                </div>

                <div class="progress-track">
                    <div class="progress-fill"
                        style="width:${Math.min(percentage, 100)}%;
                        background:${status.color}">
                    </div>
                </div>

                <span class="status-label ${status.className}">
                    ${status.label}
                </span>

                <p class="subject-meta">
                    Required: ${subject.required}%
                </p>

                <p class="subject-meta">${advice}</p>

                <div class="form-group" style="margin-top:13px">
                    <label for="mode-${subject.id}">
                        Attendance Method
                    </label>

                    <select id="mode-${subject.id}"
                        data-action="change-mode"
                        data-id="${subject.id}">

                        <option value="manual"
                            ${subject.mode === "manual" ? "selected" : ""}>
                            Manual Entry
                        </option>

                        <option value="daily"
                            ${subject.mode === "daily" ? "selected" : ""}>
                            Daily Tracking
                        </option>
                    </select>
                </div>

                ${subject.mode === "daily" ? dailyTracker : ""}

                <button type="button"
                    class="delete-button"
                    data-action="delete"
                    data-id="${subject.id}">
                    Delete Subject
                </button>
            </article>
        `;
    }).join("");
}


// ==========================================
// 7. SUBJECT ACTIONS
// ==========================================

subjectsList.addEventListener("click", function(event) {
    const button = event.target.closest("button[data-action]");

    if (!button) return;

    const id = Number(button.dataset.id);
    const subject = subjects.find(s => s.id === id);

    if (!subject) return;

    const action = button.dataset.action;

    if (action === "delete") {
        subjects = subjects.filter(s => s.id !== id);
        saveSubjects();
        renderDashboard();
        return;
    }

    if (action === "present" || action === "absent") {
        const date = document.getElementById(`date-${id}`).value;

        if (!date || date > getTodayDate()) {
            alert("Select a valid date.");
            return;
        }

        subject.records.push({
            date,
            status: action === "present" ? "Present" : "Absent"
        });

        saveSubjects();
        renderDashboard();
    }
});

subjectsList.addEventListener("change", function(event) {
    const select = event.target.closest(
        'select[data-action="change-mode"]'
    );

    if (!select) return;

    const subject = subjects.find(
        s => s.id === Number(select.dataset.id)
    );

    if (!subject) return;

    subject.mode = select.value;

    saveSubjects();
    renderDashboard();
});


// ==========================================
// 8. DASHBOARD STATISTICS
// ==========================================

function renderStatistics() {
    let attended = 0;
    let total = 0;

    subjects.forEach(subject => {
        const data = getAttendance(subject);

        attended += data.attended;
        total += data.total;
    });

    const percentage = getPercentage(attended, total);

    overallAttendance.textContent = `${percentage.toFixed(1)}%`;
    overallProgress.style.width = `${Math.min(percentage, 100)}%`;

    totalClassesElement.textContent = total;
    presentClassesElement.textContent = attended;
    totalSubjectsElement.textContent = subjects.length;
}


// ==========================================
// 9. RECENT ACTIVITY
// ==========================================

function renderRecentActivity() {
    const activities = [];

    subjects.forEach(subject => {
        subject.records.forEach(record => {
            activities.push({
                name: subject.name,
                date: record.date,
                status: record.status
            });
        });
    });

    activities.sort((a, b) => b.date.localeCompare(a.date));

    const latest = activities.slice(0, 8);

    if (latest.length === 0) {
        recentActivity.innerHTML = `
            <div class="empty-state">
                <h3>No activity yet</h3>
                <p>Your daily attendance will appear here.</p>
            </div>
        `;
        return;
    }

    recentActivity.innerHTML = latest.map(item => {
        const cls = item.status === "Present" ? "present" : "absent";

        return `
            <div class="activity-item">
                <div class="activity-info">
                    <span class="activity-dot ${cls}"></span>
                    <div>
                        <strong>${escapeHTML(item.name)}</strong>
                        <small>${item.date}</small>
                    </div>
                </div>

                <span class="activity-status ${cls}">
                    ${item.status}
                </span>
            </div>
        `;
    }).join("");
}


// ==========================================
// 10. WEEKLY ANALYTICS
// ==========================================

function renderWeeklyChart() {
    const days = [];

    for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);

        const dateString = [
            date.getFullYear(),
            String(date.getMonth() + 1).padStart(2, "0"),
            String(date.getDate()).padStart(2, "0")
        ].join("-");

        days.push({
            date: dateString,
            label: date.toLocaleDateString("en-IN", {
                weekday: "short"
            }),
            attended: 0,
            total: 0
        });
    }

    subjects.forEach(subject => {
        subject.records.forEach(record => {
            const day = days.find(d => d.date === record.date);

            if (day) {
                day.total++;

                if (record.status === "Present") {
                    day.attended++;
                }
            }
        });
    });

    if (!days.some(day => day.total > 0)) {
        weeklyChart.innerHTML = `
            <div class="chart-empty">
                <span>▥</span>
                <p>Attendance analytics will appear here after recording classes.</p>
            </div>
        `;
        return;
    }

    weeklyChart.innerHTML = `
        <div style="
            display:grid;
            grid-template-columns:repeat(7,1fr);
            gap:12px;
            align-items:end;
            min-height:170px;
            padding:12px 4px;
        ">
            ${days.map(day => {
                const percentage = day.total
                    ? day.attended / day.total * 100
                    : 0;

                return `
                    <div style="
                        display:flex;
                        flex-direction:column;
                        align-items:center;
                        justify-content:end;
                        gap:8px;
                        height:150px;
                    ">
                        <small style="color:#78827c;font-size:10px">
                            ${day.total ? percentage.toFixed(0) + "%" : "—"}
                        </small>

                        <div style="
                            height:100px;
                            width:100%;
                            max-width:35px;
                            background:#edf0ed;
                            border-radius:5px;
                            display:flex;
                            align-items:end;
                            overflow:hidden;
                        ">
                            <div style="
                                height:${percentage}%;
                                width:100%;
                                background:#16834a;
                                border-radius:5px;
                            "></div>
                        </div>

                        <small style="color:#78827c;font-size:10px">
                            ${day.label}
                        </small>
                    </div>
                `;
            }).join("")}
        </div>
    `;
}


// ==========================================
// 11. REFRESH DASHBOARD
// ==========================================

function renderDashboard() {
    renderSubjects();
    renderStatistics();
    renderRecentActivity();
    renderWeeklyChart();
}


// ==========================================
// 12. START APPLICATION
// ==========================================

updateFormMode();
renderDashboard();
// LOGOUT FUNCTION
const logoutBtn = document.getElementById("logoutBtn");

if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
        const { error } = await supabaseClient.auth.signOut();

        if (error) {
            alert("Logout failed: " + error.message);
            return;
        }

        window.location.replace("auth.html");
    });
}
// TEST READING SUBJECTS FROM SUPABASE
async function testLoadCloudSubjects() {
    const { data, error } = await supabaseClient
        .from("subjects")
        .select("id, name, mode, attended, total, required");

    if (error) {
        console.error("Cloud loading error:", error);
        alert("Unable to load subjects: " + error.message);
        return;
    }

    console.log("Subjects retrieved from cloud:", data);

    alert(
        "Cloud reading successful! Found " +
        data.length +
        " subject(s) in your account."
    );
}

testLoadCloudSubjects();