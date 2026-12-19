
/* ==========================================
   ATTENDSAFE 3.6
   Cloud Storage + Student Profile
   Separate Attendance Marking Section
   Attendance Management
   CSV & PDF Export
   Smart Insights
   Browser Notifications
   Monthly Calendar
========================================== */

// ==========================================
// 1. ELEMENTS
// ==========================================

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
// 2. APPLICATION DATA
// ==========================================

let subjects = [];
let currentUserId = null;
let isSaving = false;
let appStarted = false;

let calendarDate = new Date();
calendarDate.setDate(1);

// ==========================================
// 3. HELPERS
// ==========================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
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

function showMessage(element, message, type = "error") {
    if (!element) return;

    element.textContent = message;
    element.style.color = type === "success" ? "#16834a" : "#d34b4b";
}

function getErrorMessage(error) {
    if (!navigator.onLine) {
        return "No internet connection. Please check your network.";
    }

    return error?.message || "Something went wrong. Please try again.";
}

function getAttendance(subject) {
    if (subject.mode === "daily") {
        const records = subject.records || [];

        return {
            attended: records.filter(
                record => record.status === "Present"
            ).length,
            total: records.length
        };
    }

    return {
        attended: Number(subject.attended) || 0,
        total: Number(subject.total) || 0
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
// 4. LOAD PROFILE
// ==========================================

async function loadProfileFromCloud() {
    const { data: userData, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError) throw userError;

    const user = userData.user;

    if (!user) {
        window.location.replace("auth.html");
        return;
    }

    let fullName = user.user_metadata?.full_name || "Student";
    let rollNumber = user.user_metadata?.roll_number || "";
    const email = user.email || "";

    const { data: profile, error } = await supabaseClient
        .from("profiles")
        .select("full_name, roll_number")
        .eq("id", user.id)
        .maybeSingle();

    if (error) {
        console.warn("Profile loading warning:", error.message);
    } else if (profile) {
        fullName = profile.full_name || fullName;
        rollNumber = profile.roll_number || rollNumber;
    }

    const initials = fullName
        .trim()
        .split(/\s+/)
        .map(word => word.charAt(0))
        .join("")
        .substring(0, 2)
        .toUpperCase() || "S";

    const setText = (id, value) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    };

    const setValue = (id, value) => {
        const element = document.getElementById(id);
        if (element) element.value = value;
    };

    setText("profileAvatar", initials);
    setText("profileName", fullName);
    setText("profileEmail", email);

    setText("profilePageAvatar", initials);
    setText("profilePageName", fullName);
    setText("profilePageEmail", email);

    setValue("profileFullName", fullName);
    setValue("profileRollNumber", rollNumber);
    setValue("profileEmailInput", email);
}

// ==========================================
// 5. LOAD SUBJECTS
// ==========================================

async function loadSubjectsFromCloud() {
    const { data: userData, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError) throw userError;

    if (!userData.user) {
        window.location.replace("auth.html");
        return false;
    }

    currentUserId = userData.user.id;

    const { data: subjectRows, error: subjectError } =
        await supabaseClient
            .from("subjects")
            .select("id, user_id, name, mode, attended, total, required, created_at")
            .eq("user_id", currentUserId)
            .order("created_at", { ascending: true });

    if (subjectError) throw subjectError;

    const { data: recordRows, error: recordError } =
        await supabaseClient
            .from("attendance_records")
            .select("id, subject_id, user_id, attendance_date, status")
            .eq("user_id", currentUserId)
            .order("attendance_date", { ascending: true });

    if (recordError) throw recordError;

    subjects = (subjectRows || []).map(row => ({
        id: row.id,
        name: row.name,
        mode: row.mode,
        attended: Number(row.attended),
        total: Number(row.total),
        required: Number(row.required),

        records: (recordRows || [])
            .filter(record => record.subject_id === row.id)
            .map(record => ({
                id: record.id,
                date: record.attendance_date,
                status: record.status === "present" ? "Present" : "Absent"
            }))
    }));

    return true;
}

// ==========================================
// 6. FORM MODE
// ==========================================

function updateFormMode() {
    if (!manualFields || !attendanceModeInput) return;

    manualFields.style.display =
        attendanceModeInput.value === "manual" ? "grid" : "none";
}

// ==========================================
// 7. ADD SUBJECT
// ==========================================

async function addSubject(event) {
    event.preventDefault();

    if (isSaving) return;

    const name = subjectNameInput.value.trim();
    const mode = attendanceModeInput.value;
    const attended = Number(attendedInput.value);
    const total = Number(totalInput.value);
    const required = Number(requiredInput.value);

    showMessage(errorMessage, "");

    if (!name) {
        showMessage(errorMessage, "Enter a subject name.");
        return;
    }

    if (subjects.some(subject =>
        subject.name.toLowerCase() === name.toLowerCase()
    )) {
        showMessage(errorMessage, "Subject already exists.");
        return;
    }

    if (!Number.isFinite(required) || required <= 0 || required > 100) {
        showMessage(errorMessage, "Required attendance must be between 1 and 100.");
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
            showMessage(errorMessage, "Enter valid attendance numbers.");
            return;
        }
    }

    isSaving = true;

    const submitButton = subjectForm.querySelector('button[type="submit"]');

    if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = "Saving...";
    }

    try {
        if (!currentUserId) {
            throw new Error("Your session expired. Please sign in again.");
        }

        const newSubject = {
            user_id: currentUserId,
            name,
            mode,
            attended: mode === "manual" ? attended : 0,
            total: mode === "manual" ? total : 0,
            required
        };

        const { data, error } = await supabaseClient
            .from("subjects")
            .insert(newSubject)
            .select("id, name, mode, attended, total, required")
            .single();

        if (error) throw error;

        subjects.push({
            ...data,
            attended: Number(data.attended),
            total: Number(data.total),
            required: Number(data.required),
            records: []
        });

        subjectForm.reset();

        attendanceModeInput.value = "manual";
        attendedInput.value = 0;
        totalInput.value = 0;
        requiredInput.value = 75;

        updateFormMode();
        renderDashboard();

        showMessage(errorMessage, "Subject added successfully!", "success");

    } catch (error) {
        console.error("Add subject error:", error);
        showMessage(errorMessage, getErrorMessage(error));

    } finally {
        isSaving = false;

        if (submitButton) {
            submitButton.disabled = false;
            submitButton.textContent = "+ Add Subject";
        }
    }
}

// ==========================================
// 8. SUBJECT HISTORY
// ==========================================

function renderSubjectHistory(subject) {
    if (!subject.records.length) {
        return `<p class="no-history">No classes recorded yet.</p>`;
    }

    return [...subject.records]
        .slice(-5)
        .reverse()
        .map(record => {
            const cls = record.status === "Present" ? "present" : "absent";

            return `
                <div class="history-item">
                    <span>${escapeHTML(record.date)}</span>
                    <span class="history-status ${cls}">
                        ${record.status}
                    </span>
                </div>
            `;
        }).join("");
}

// ==========================================
// 9. SEPARATE ATTENDANCE MARKING SECTION
// ==========================================

function renderAttendanceMarkingSection() {
    let section = document.getElementById("attendanceMarkingSection");

    if (!section) {
        section = document.createElement("section");
        section.id = "attendanceMarkingSection";

        section.style.cssText = `
            background:#ffffff;
            border:1px solid #e2e9e3;
            border-radius:14px;
            padding:22px;
            margin:0 0 22px;
            box-shadow:0 3px 12px rgba(0,0,0,0.04);
        `;

        const subjectsSection = document.getElementById("subjects");

        if (subjectsSection && subjectsSection.parentNode) {
            subjectsSection.parentNode.insertBefore(
                section,
                subjectsSection
            );
        } else if (subjectsList && subjectsList.parentNode) {
            subjectsList.parentNode.insertBefore(section, subjectsList);
        }
    }

    const dailySubjects = subjects.filter(
        subject => subject.mode === "daily"
    );

    const previousSelection =
        document.getElementById("markAttendanceSubject")?.value;

    const selectedSubject = dailySubjects.find(
        subject => String(subject.id) === String(previousSelection)
    ) || dailySubjects[0];

    section.innerHTML = `
        <div style="margin-bottom:18px">
            <h2 style="
                color:#183d2b;
                margin:0 0 6px;
                font-size:21px;
            ">
                Mark Attendance
            </h2>

            <p style="
                color:#78827c;
                font-size:13px;
                margin:0;
            ">
                Select a subject and record attendance for a date.
            </p>
        </div>

        ${
            dailySubjects.length
            ? `
                <div style="
                    display:grid;
                    grid-template-columns:repeat(auto-fit,minmax(220px,1fr));
                    gap:15px;
                    margin-bottom:17px;
                ">
                    <div>
                        <label for="markAttendanceSubject"
                            style="
                                display:block;
                                margin-bottom:7px;
                                font-weight:600;
                                color:#183d2b;
                            ">
                            Select Subject
                        </label>

                        <select id="markAttendanceSubject"
                            style="
                                width:100%;
                                padding:12px;
                                border:1px solid #dce5dd;
                                border-radius:8px;
                                background:#fff;
                                color:#202923;
                            ">
                            ${dailySubjects.map(subject => `
                                <option
                                    value="${escapeHTML(subject.id)}"
                                    ${String(subject.id) === String(selectedSubject.id) ? "selected" : ""}>
                                    ${escapeHTML(subject.name)}
                                </option>
                            `).join("")}
                        </select>
                    </div>

                    <div>
                        <label for="markAttendanceDate"
                            style="
                                display:block;
                                margin-bottom:7px;
                                font-weight:600;
                                color:#183d2b;
                            ">
                            Select Date
                        </label>

                        <input type="date"
                            id="markAttendanceDate"
                            value="${getTodayDate()}"
                            max="${getTodayDate()}"
                            style="
                                width:100%;
                                padding:11px;
                                border:1px solid #dce5dd;
                                border-radius:8px;
                                color:#202923;
                            ">
                    </div>
                </div>

                <div style="
                    display:grid;
                    grid-template-columns:1fr 1fr;
                    gap:12px;
                ">
                    <button type="button"
                        data-mark-action="present"
                        style="
                            background:#16834a;
                            color:white;
                            border:0;
                            padding:14px;
                            border-radius:9px;
                            font-weight:700;
                            font-size:15px;
                            cursor:pointer;
                        ">
                        ✓ Present
                    </button>

                    <button type="button"
                        data-mark-action="absent"
                        style="
                            background:#d34b4b;
                            color:white;
                            border:0;
                            padding:14px;
                            border-radius:9px;
                            font-weight:700;
                            font-size:15px;
                            cursor:pointer;
                        ">
                        ✕ Absent
                    </button>
                </div>

                <p id="markAttendanceMessage"
                    style="margin:12px 0 0;font-size:13px"
                    aria-live="polite"></p>
            `
            : `
                <div style="
                    background:#f3f6f3;
                    border-radius:9px;
                    padding:15px;
                    color:#78827c;
                    font-size:13px;
                ">
                    No subjects are using Daily Tracking yet.
                    Change a subject's Attendance Method to Daily Tracking
                    to mark attendance here.
                </div>
            `
        }
    `;

    if (!section.dataset.listenerAdded) {
        section.addEventListener("click", handleAttendanceMarking);
        section.dataset.listenerAdded = "true";
    }
}

async function handleAttendanceMarking(event) {
    const button = event.target.closest("[data-mark-action]");

    if (!button || isSaving) return;

    const subjectId =
        document.getElementById("markAttendanceSubject")?.value;

    const date =
        document.getElementById("markAttendanceDate")?.value;

    const message = document.getElementById("markAttendanceMessage");

    const subject = subjects.find(
        item => String(item.id) === String(subjectId)
    );

    if (!subject || subject.mode !== "daily") {
        showMessage(message, "Please select a valid daily-tracking subject.");
        return;
    }

    if (!date || date > getTodayDate()) {
        showMessage(message, "Please select a valid date.");
        return;
    }

    const action = button.dataset.markAction;
    const status = action === "present" ? "present" : "absent";

    button.disabled = true;

    const originalText = button.textContent;
    button.textContent = "Saving...";

    try {
        const { error } = await supabaseClient
            .from("attendance_records")
            .upsert({
                subject_id: subject.id,
                user_id: currentUserId,
                attendance_date: date,
                status
            }, {
                onConflict: "subject_id,attendance_date"
            });

        if (error) throw error;

        const existing = subject.records.find(
            record => record.date === date
        );

        if (existing) {
            existing.status = status === "present" ? "Present" : "Absent";
        } else {
            subject.records.push({
                date,
                status: status === "present" ? "Present" : "Absent"
            });
        }

        subject.records.sort((a, b) =>
            a.date.localeCompare(b.date)
        );

        renderDashboard();

        showMessage(
            document.getElementById("markAttendanceMessage"),
            `${subject.name}: ${status === "present" ? "Present" : "Absent"} saved successfully!`,
            "success"
        );

    } catch (error) {
        console.error("Attendance marking error:", error);
        showMessage(message, getErrorMessage(error));

    } finally {
        if (button.isConnected) {
            button.disabled = false;
            button.textContent = originalText;
        }
    }
}

// ==========================================
// 10. RENDER SUBJECTS
// ==========================================

function renderSubjects() {
    if (!subjectsList) return;

    if (!subjects.length) {
        subjectsList.innerHTML = `
            <div class="empty-state">
                <h3>No subjects added</h3>
                <p>Add your first subject to see attendance.</p>
            </div>
        `;
        return;
    }

    subjectsList.innerHTML = subjects.map(subject => {
        const { attended, total } = getAttendance(subject);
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
                        style="
                            width:${Math.min(percentage, 100)}%;
                            background:${status.color};
                        ">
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

                ${
                    subject.mode === "daily"
                    ? `
                        <div class="history-section" style="margin-top:14px">
                            <h4>Recent Records</h4>
                            ${renderSubjectHistory(subject)}
                        </div>
                    `
                    : ""
                }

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
// 11. SUBJECT ACTIONS
// ==========================================

async function handleSubjectClick(event) {
    const button = event.target.closest("button[data-action]");

    if (!button || isSaving) return;

    const id = button.dataset.id;

    const subject = subjects.find(
        item => String(item.id) === String(id)
    );

    if (!subject) return;

    const action = button.dataset.action;

    if (action === "delete") {
        if (!confirm(`Delete ${subject.name} and its attendance records?`)) {
            return;
        }
    }

    button.disabled = true;

    const originalText = button.textContent;
    button.textContent = "Please wait...";

    try {
        if (action === "delete") {
            const { error } = await supabaseClient
                .from("subjects")
                .delete()
                .eq("id", subject.id)
                .eq("user_id", currentUserId);

            if (error) throw error;

            subjects = subjects.filter(
                item => String(item.id) !== String(id)
            );

            renderDashboard();
            return;
        }

    } catch (error) {
        console.error("Subject action error:", error);
        alert("Operation failed: " + getErrorMessage(error));

    } finally {
        if (button.isConnected) {
            button.disabled = false;
            button.textContent = originalText;
        }
    }
}

// ==========================================
// 12. CHANGE ATTENDANCE MODE
// ==========================================

async function handleSubjectChange(event) {
    const select = event.target.closest(
        'select[data-action="change-mode"]'
    );

    if (!select || isSaving) return;

    const subject = subjects.find(
        item => String(item.id) === String(select.dataset.id)
    );

    if (!subject) return;

    const newMode = select.value;
    const previousMode = subject.mode;

    select.disabled = true;

    try {
        const { error } = await supabaseClient
            .from("subjects")
            .update({ mode: newMode })
            .eq("id", subject.id)
            .eq("user_id", currentUserId);

        if (error) throw error;

        subject.mode = newMode;
        renderDashboard();

    } catch (error) {
        console.error("Mode update error:", error);

        alert("Unable to change attendance mode: " + getErrorMessage(error));

        select.value = previousMode;
        select.disabled = false;
    }
}

// ==========================================
// 13. STATISTICS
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

    if (overallAttendance) {
        overallAttendance.textContent = `${percentage.toFixed(1)}%`;
    }

    if (overallProgress) {
        overallProgress.style.width = `${Math.min(percentage, 100)}%`;
    }

    if (totalClassesElement) totalClassesElement.textContent = total;
    if (presentClassesElement) presentClassesElement.textContent = attended;
    if (totalSubjectsElement) totalSubjectsElement.textContent = subjects.length;
}

// ==========================================
// 14. RECENT ACTIVITY
// ==========================================

function renderRecentActivity() {
    if (!recentActivity) return;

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

    if (!latest.length) {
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
                        <small>${escapeHTML(item.date)}</small>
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
// 15. WEEKLY ANALYTICS
// ==========================================

function renderWeeklyChart() {
    if (!weeklyChart) return;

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
            const day = days.find(item => item.date === record.date);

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
// 16. SMART INSIGHTS
// ==========================================

function renderSmartAlerts() {
    let panel = document.getElementById("smartAlerts");

    if (!panel) {
        panel = document.createElement("details");
        panel.id = "smartAlerts";
        panel.style.cssText = `
            background:#ffffff;
            border:1px solid #e5ebe6;
            border-radius:12px;
            padding:15px 18px;
            margin:16px 0;
        `;

        const toolbar = document.getElementById("exportToolbar");

        if (toolbar) {
            toolbar.insertAdjacentElement("afterend", panel);
        } else {
            const heading = document.querySelector(".page-heading");
            if (!heading) return;

            heading.insertAdjacentElement("afterend", panel);
        }

        panel.open = false;
    }

    const title = `
        <summary style="
            cursor:pointer;
            color:#183d2b;
            font-weight:700;
            font-size:15px;
        ">
            Smart Attendance Insights
            <span style="
                color:#78827c;
                font-size:12px;
                font-weight:400;
                margin-left:6px;
            ">
                View predictions
            </span>
        </summary>
    `;

    if (!subjects.length) {
        panel.innerHTML = title + `
            <p style="color:#78827c;font-size:13px;margin-top:12px">
                Add subjects to receive smart attendance predictions.
            </p>
        `;
        return;
    }

    const alerts = subjects.map(subject => {
        const { attended, total } = getAttendance(subject);
        const percentage = getPercentage(attended, total);

        const recovery = getRecoveryClasses(
            attended, total, subject.required
        );

        const safe = getSafeAbsences(
            attended, total, subject.required
        );

        let message = "Start recording attendance.";
        let color = "#78827c";
        let background = "#f3f5f3";

        if (total > 0 && percentage < subject.required) {
            message = recovery === Infinity
                ? "Required attendance cannot be recovered."
                : `Attend the next ${recovery} consecutive classes to recover.`;

            color = "#b83232";
            background = "#fff0f0";

        } else if (total > 0 && percentage < subject.required + 5) {
            message = `Close to the attendance limit. You can miss ${safe} more classes.`;
            color = "#a16b12";
            background = "#fff8e8";

        } else if (total > 0) {
            message = `Attendance is safe. You can miss ${safe} more classes.`;
            color = "#16834a";
            background = "#edf8f0";
        }

        return `
            <div style="
                display:flex;
                justify-content:space-between;
                align-items:center;
                gap:12px;
                flex-wrap:wrap;
                padding:12px;
                margin-top:10px;
                border-radius:9px;
                background:${background};
            ">
                <div>
                    <strong>${escapeHTML(subject.name)}</strong>
                    <p style="color:${color};font-size:13px;margin-top:5px">
                        ${escapeHTML(message)}
                    </p>
                </div>
                <strong style="color:${color}">
                    ${percentage.toFixed(1)}%
                </strong>
            </div>
        `;
    }).join("");

    panel.innerHTML = title + `<div style="margin-top:12px">${alerts}</div>`;
}

// ==========================================
// 17. MONTHLY CALENDAR
// ==========================================

function renderAttendanceCalendar() {
    let panel = document.getElementById("attendanceCalendar");

    if (!panel) {
        panel = document.createElement("details");
        panel.id = "attendanceCalendar";

        panel.style.cssText = `
            background:#ffffff;
            border:1px solid #e5ebe6;
            border-radius:12px;
            padding:15px 18px;
            margin:16px 0;
        `;

        const insights = document.getElementById("smartAlerts");
        const toolbar = document.getElementById("exportToolbar");

        if (insights) {
            insights.insertAdjacentElement("afterend", panel);
        } else if (toolbar) {
            toolbar.insertAdjacentElement("afterend", panel);
        } else {
            const heading = document.querySelector(".page-heading");
            if (!heading) return;

            heading.insertAdjacentElement("afterend", panel);
        }

        panel.open = false;

        panel.addEventListener("click", event => {
            const button = event.target.closest("[data-calendar-action]");
            if (!button) return;

            event.preventDefault();

            calendarDate.setDate(1);

            if (button.dataset.calendarAction === "previous") {
                calendarDate.setMonth(calendarDate.getMonth() - 1);
            }

            if (button.dataset.calendarAction === "next") {
                calendarDate.setMonth(calendarDate.getMonth() + 1);
            }

            renderAttendanceCalendar();
        });
    }

    const wasOpen = panel.open;

    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();

    const monthName = calendarDate.toLocaleDateString("en-IN", {
        month: "long",
        year: "numeric"
    });

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const monthPrefix =
        `${year}-${String(month + 1).padStart(2, "0")}`;

    const monthRecords = [];

    subjects.forEach(subject => {
        if (subject.mode !== "daily") return;

        subject.records.forEach(record => {
            if (record.date.startsWith(monthPrefix)) {
                monthRecords.push({
                    subject: subject.name,
                    date: record.date,
                    status: record.status
                });
            }
        });
    });

    const presentCount = monthRecords.filter(
        record => record.status === "Present"
    ).length;

    const absentCount = monthRecords.filter(
        record => record.status === "Absent"
    ).length;

    const totalCount = monthRecords.length;
    const percentage = getPercentage(presentCount, totalCount);

    let cells = "";

    for (let i = 0; i < firstDay; i++) {
        cells += `<div></div>`;
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const dateString =
            `${monthPrefix}-${String(day).padStart(2, "0")}`;

        const dayRecords = monthRecords.filter(
            record => record.date === dateString
        );

        const hasPresent = dayRecords.some(
            record => record.status === "Present"
        );

        const hasAbsent = dayRecords.some(
            record => record.status === "Absent"
        );

        let background = "#f3f5f3";
        let color = "#59645c";
        let indicator = "";

        if (hasPresent && hasAbsent) {
            background = "#fff4d9";
            color = "#956b16";
            indicator = "Mixed";
        } else if (hasPresent) {
            background = "#e4f4e8";
            color = "#16834a";
            indicator = "Present";
        } else if (hasAbsent) {
            background = "#fde8e8";
            color = "#c03939";
            indicator = "Absent";
        }

        const tooltip = dayRecords.length
            ? dayRecords.map(record =>
                `${record.subject}: ${record.status}`
            ).join(" | ")
            : "No attendance recorded";

        cells += `
            <div title="${escapeHTML(tooltip)}"
                style="
                    min-height:48px;
                    display:flex;
                    flex-direction:column;
                    align-items:center;
                    justify-content:center;
                    gap:3px;
                    border-radius:8px;
                    background:${background};
                    color:${color};
                    ${dateString === getTodayDate()
                        ? "outline:2px solid #183d2b;" : ""}
                ">
                <strong>${day}</strong>
                <span style="font-size:9px">${indicator}</span>
            </div>
        `;
    }

    panel.innerHTML = `
        <summary style="
            cursor:pointer;
            color:#183d2b;
            font-weight:700;
            font-size:15px;
        ">
            Monthly Attendance Calendar
            <span style="
                color:#78827c;
                font-size:12px;
                font-weight:400;
                margin-left:6px;
            ">
                Open calendar
            </span>
        </summary>

        <div style="margin-top:18px">
            <div style="
                display:flex;
                align-items:center;
                justify-content:space-between;
                flex-wrap:wrap;
                gap:12px;
                margin-bottom:15px;
            ">
                <strong style="color:#183d2b">${monthName}</strong>

                <div style="display:flex;gap:8px">
                    <button type="button"
                        data-calendar-action="previous"
                        style="padding:7px 13px;border:1px solid #dce5dd;border-radius:7px;background:#f3f6f3;cursor:pointer">
                        ‹
                    </button>

                    <button type="button"
                        data-calendar-action="next"
                        style="padding:7px 13px;border:1px solid #dce5dd;border-radius:7px;background:#f3f6f3;cursor:pointer">
                        ›
                    </button>
                </div>
            </div>

            <div style="
                display:grid;
                grid-template-columns:repeat(7,minmax(0,1fr));
                gap:6px;
                text-align:center;
                margin-bottom:7px;
            ">
                ${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
                    .map(day => `
                        <div style="font-size:11px;font-weight:700;color:#78827c">
                            ${day}
                        </div>
                    `).join("")}
            </div>

            <div style="
                display:grid;
                grid-template-columns:repeat(7,minmax(0,1fr));
                gap:6px;
            ">
                ${cells}
            </div>

            <div style="
                display:flex;
                flex-wrap:wrap;
                gap:15px;
                margin-top:15px;
                font-size:12px;
                color:#59645c;
            ">
                <span>🟢 Present</span>
                <span>🔴 Absent</span>
                <span>🟡 Mixed</span>
                <span>⚪ No record</span>
            </div>

            <div style="
                display:grid;
                grid-template-columns:repeat(auto-fit,minmax(100px,1fr));
                gap:10px;
                margin-top:15px;
            ">
                <div style="background:#edf8f0;padding:12px;border-radius:9px">
                    <small>Present</small>
                    <h3 style="color:#16834a">${presentCount}</h3>
                </div>

                <div style="background:#fff0f0;padding:12px;border-radius:9px">
                    <small>Absent</small>
                    <h3 style="color:#c03939">${absentCount}</h3>
                </div>

                <div style="background:#f3f5f3;padding:12px;border-radius:9px">
                    <small>Total Records</small>
                    <h3>${totalCount}</h3>
                </div>

                <div style="background:#f3f5f3;padding:12px;border-radius:9px">
                    <small>Attendance</small>
                    <h3>${percentage.toFixed(1)}%</h3>
                </div>
            </div>

            ${subjects.every(subject => subject.mode !== "daily") ? `
                <p style="color:#78827c;font-size:12px;margin-top:12px">
                    Switch a subject to Daily Tracking to display its attendance here.
                </p>
            ` : ""}
        </div>
    `;

    panel.open = wasOpen;
}

// ==========================================
// 18. DASHBOARD REFRESH
// ==========================================

function renderDashboard() {
    renderAttendanceMarkingSection();
    renderSubjects();
    renderStatistics();
    renderRecentActivity();
    renderWeeklyChart();
    renderSmartAlerts();
    renderAttendanceCalendar();
    checkAttendanceNotifications();
}

// ==========================================
// 19. LOGOUT
// ==========================================

async function handleLogout() {
    const logoutBtn = document.getElementById("logoutBtn");

    if (logoutBtn) {
        logoutBtn.disabled = true;
        logoutBtn.textContent = "Logging out...";
    }

    try {
        const { error } = await supabaseClient.auth.signOut();

        if (error) throw error;

        window.location.replace("auth.html");

    } catch (error) {
        console.error("Logout error:", error);
        alert("Logout failed: " + getErrorMessage(error));

        if (logoutBtn) {
            logoutBtn.disabled = false;
            logoutBtn.textContent = "Logout";
        }
    }
}

// ==========================================
// 20. EDIT PROFILE
// ==========================================

function setupProfileEditing() {
    const profileSection = document.getElementById("profile");
    const nameInput = document.getElementById("profileFullName");
    const rollInput = document.getElementById("profileRollNumber");
    const emailInput = document.getElementById("profileEmailInput");

    if (!profileSection || !nameInput || !rollInput || !emailInput) return;
    if (document.getElementById("profileEditActions")) return;

    const actions = document.createElement("div");
    actions.id = "profileEditActions";
    actions.style.cssText = "display:flex;gap:12px;flex-wrap:wrap;margin-top:20px;";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.textContent = "Edit Profile";

    const saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.textContent = "Save Changes";
    saveBtn.hidden = true;

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.textContent = "Cancel";
    cancelBtn.hidden = true;

    const message = document.createElement("p");
    message.style.marginTop = "12px";
    message.setAttribute("aria-live", "polite");

    actions.append(editBtn, saveBtn, cancelBtn);
    profileSection.append(actions, message);

    let originalName = "";
    let originalRoll = "";

    function setEditing(enabled) {
        nameInput.readOnly = !enabled;
        rollInput.readOnly = !enabled;

        editBtn.hidden = enabled;
        saveBtn.hidden = !enabled;
        cancelBtn.hidden = !enabled;
    }

    editBtn.addEventListener("click", () => {
        originalName = nameInput.value;
        originalRoll = rollInput.value;

        showMessage(message, "");
        setEditing(true);
    });

    cancelBtn.addEventListener("click", () => {
        nameInput.value = originalName;
        rollInput.value = originalRoll;

        showMessage(message, "");
        setEditing(false);
    });

    saveBtn.addEventListener("click", async () => {
        const fullName = nameInput.value.trim();
        const rollNumber = rollInput.value.trim();

        if (!fullName || !rollNumber) {
            showMessage(message, "Please enter both your name and roll number.");
            return;
        }

        if (!currentUserId) {
            showMessage(message, "Your account could not be identified. Please refresh.");
            return;
        }

        saveBtn.disabled = true;
        saveBtn.textContent = "Saving...";

        try {
            const { error } = await supabaseClient
                .from("profiles")
                .upsert({
                    id: currentUserId,
                    full_name: fullName,
                    roll_number: rollNumber
                }, {
                    onConflict: "id"
                });

            if (error) throw error;

            const { error: authError } =
                await supabaseClient.auth.updateUser({
                    data: {
                        full_name: fullName,
                        roll_number: rollNumber
                    }
                });

            if (authError) {
                console.warn("Metadata update warning:", authError.message);
            }

            const initials = fullName
                .trim()
                .split(/\s+/)
                .map(word => word.charAt(0))
                .join("")
                .substring(0, 2)
                .toUpperCase() || "S";

            const setText = (id, value) => {
                const element = document.getElementById(id);
                if (element) element.textContent = value;
            };

            setText("profileName", fullName);
            setText("profilePageName", fullName);
            setText("profileAvatar", initials);
            setText("profilePageAvatar", initials);

            showMessage(message, "Profile updated successfully!", "success");
            setEditing(false);

        } catch (error) {
            console.error("Profile update error:", error);
            showMessage(message, "Could not save profile: " + getErrorMessage(error));

        } finally {
            saveBtn.disabled = false;
            saveBtn.textContent = "Save Changes";
        }
    });

    emailInput.readOnly = true;
    setEditing(false);
}

// ==========================================
// 21. CSV EXPORT
// ==========================================

function exportAttendanceCSV() {
    if (!subjects.length) {
        alert("No attendance data available to export.");
        return;
    }

    const rows = [[
        "Subject",
        "Attendance Mode",
        "Date",
        "Status",
        "Classes Attended",
        "Total Classes",
        "Percentage",
        "Required %"
    ]];

    subjects.forEach(subject => {
        const attendance = getAttendance(subject);
        const percentage = getPercentage(
            attendance.attended,
            attendance.total
        ).toFixed(2);

        if (subject.mode === "daily") {
            if (subject.records.length) {
                subject.records.forEach(record => {
                    rows.push([
                        subject.name,
                        "Daily",
                        record.date,
                        record.status,
                        attendance.attended,
                        attendance.total,
                        percentage,
                        subject.required
                    ]);
                });
            } else {
                rows.push([
                    subject.name, "Daily", "N/A", "No records",
                    attendance.attended, attendance.total,
                    percentage, subject.required
                ]);
            }
        } else {
            rows.push([
                subject.name, "Manual", "N/A", "N/A",
                attendance.attended, attendance.total,
                percentage, subject.required
            ]);
        }
    });

    const csv = rows.map(row =>
        row.map(value =>
            `"${String(value ?? "").replace(/"/g, '""')}"`
        ).join(",")
    ).join("\r\n");

    const blob = new Blob(["\uFEFF" + csv], {
        type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "AttendSafe_Attendance_Report.csv";

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ==========================================
// 22. PDF EXPORT
// ==========================================

function exportAttendancePDF() {
    if (!subjects.length) {
        alert("No attendance data available to export.");
        return;
    }

    const reportWindow = window.open("", "_blank");

    if (!reportWindow) {
        alert("Please allow pop-ups to export the PDF.");
        return;
    }

    const reportRows = subjects.map(subject => {
        const attendance = getAttendance(subject);

        const percentage = getPercentage(
            attendance.attended,
            attendance.total
        );

        const records = subject.mode === "daily"
            ? (subject.records.length
                ? subject.records.map(record => `
                    <tr>
                        <td>${escapeHTML(record.date)}</td>
                        <td>${escapeHTML(record.status)}</td>
                    </tr>
                `).join("")
                : `<tr><td colspan="2">No records available</td></tr>`)
            : `<tr><td colspan="2">Manual attendance entry</td></tr>`;

        return `
            <section class="subject">
                <h2>${escapeHTML(subject.name)}</h2>

                <div class="stats">
                    <div>
                        <strong>${attendance.attended}/${attendance.total}</strong>
                        <span>Classes attended</span>
                    </div>

                    <div>
                        <strong>${percentage.toFixed(1)}%</strong>
                        <span>Attendance</span>
                    </div>

                    <div>
                        <strong>${subject.required}%</strong>
                        <span>Required</span>
                    </div>
                </div>

                <table>
                    <thead>
                        <tr><th>Date</th><th>Status</th></tr>
                    </thead>
                    <tbody>${records}</tbody>
                </table>
            </section>
        `;
    }).join("");

    reportWindow.document.write(`
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <title>AttendSafe Attendance Report</title>
            <style>
                * { box-sizing:border-box; }
                body {
                    font-family:Arial,sans-serif;
                    padding:30px;
                    color:#202923;
                    max-width:1000px;
                    margin:auto;
                }
                h1,h2 { color:#183d2b; }
                .subtitle { color:#78827c;margin-bottom:25px; }
                .subject {
                    margin:25px 0;
                    padding:18px;
                    border:1px solid #dce5dd;
                    border-radius:10px;
                    page-break-inside:avoid;
                }
                .stats {
                    display:flex;
                    gap:25px;
                    flex-wrap:wrap;
                    margin:15px 0;
                }
                .stats div {
                    display:flex;
                    flex-direction:column;
                    gap:5px;
                }
                .stats strong { font-size:20px;color:#183d2b; }
                .stats span { font-size:12px;color:#78827c; }
                table {
                    width:100%;
                    border-collapse:collapse;
                    margin-top:15px;
                }
                th,td {
                    border:1px solid #dce5dd;
                    padding:10px;
                    text-align:left;
                }
                th { background:#e9eee9;color:#183d2b; }
                .print-button {
                    background:#183d2b;
                    color:white;
                    border:none;
                    padding:12px 20px;
                    border-radius:8px;
                    cursor:pointer;
                    margin-bottom:25px;
                }
                @media print {
                    body { padding:0; }
                    .print-button { display:none; }
                    .subject { break-inside:avoid; }
                }
            </style>
        </head>
        <body>
            <h1>AttendSafe</h1>
            <p class="subtitle">Student Attendance Report</p>
            <p><strong>Generated:</strong> ${new Date().toLocaleDateString("en-IN")}</p>
            <p><strong>Total subjects:</strong> ${subjects.length}</p>
            ${reportRows}
            <button class="print-button" onclick="window.print()">
                Print / Save as PDF
            </button>
        </body>
        </html>
    `);

    reportWindow.document.close();
}

// ==========================================
// 23. EXPORT TOOLBAR
// ==========================================

function setupExportButtons() {
    if (document.getElementById("exportToolbar")) return;

    const target = document.querySelector(".page-heading");
    if (!target) return;

    const toolbar = document.createElement("div");
    toolbar.id = "exportToolbar";

    toolbar.style.cssText = `
        display:flex;
        align-items:center;
        gap:9px;
        flex-wrap:wrap;
        margin:12px 0 18px;
    `;

    toolbar.innerHTML = `
        <button type="button" id="exportCSV"
            style="
                background:#183d2b;color:white;border:0;
                padding:10px 15px;border-radius:8px;
                cursor:pointer;font-weight:600;
            ">
            ↓ CSV
        </button>

        <button type="button" id="exportPDF"
            style="
                background:#e9eee9;color:#183d2b;
                border:1px solid #d5dfd7;
                padding:10px 15px;border-radius:8px;
                cursor:pointer;font-weight:600;
            ">
            ↓ PDF
        </button>

        <button type="button" id="enableNotifications"
            style="
                background:#edf5ef;color:#183d2b;
                border:1px solid #d5dfd7;
                padding:10px 15px;border-radius:8px;
                cursor:pointer;font-weight:600;
            ">
            🔔 Notifications
        </button>
    `;

    target.insertAdjacentElement("afterend", toolbar);

    document.getElementById("exportCSV")
        .addEventListener("click", exportAttendanceCSV);

    document.getElementById("exportPDF")
        .addEventListener("click", exportAttendancePDF);

    document.getElementById("enableNotifications")
        .addEventListener("click", enableAttendSafeNotifications);
}

// ==========================================
// 24. NOTIFICATIONS
// ==========================================

async function enableAttendSafeNotifications() {
    if (!("Notification" in window)) {
        alert("Your browser does not support notifications.");
        return;
    }

    if (!window.isSecureContext) {
        alert("Notifications require HTTPS or localhost.");
        return;
    }

    try {
        const permission = await Notification.requestPermission();

        if (permission === "granted") {
            alert("AttendSafe notifications enabled successfully!");
            checkAttendanceNotifications();
        } else {
            alert("Notification permission was not granted.");
        }

    } catch (error) {
        console.error("Notification permission error:", error);
        alert("Unable to enable notifications.");
    }
}

function checkAttendanceNotifications() {
    if (!("Notification" in window)) return;
    if (Notification.permission !== "granted") return;
    if (!currentUserId) return;

    subjects.forEach(subject => {
        const { attended, total } = getAttendance(subject);

        if (total === 0) return;

        const percentage = getPercentage(attended, total);

        let alertType = "";
        let message = "";

        if (percentage < subject.required) {
            alertType = "danger";
            message =
                `${subject.name}: Attendance is ${percentage.toFixed(1)}%. ` +
                `Required attendance is ${subject.required}%.`;

        } else if (percentage < subject.required + 5) {
            alertType = "warning";
            message =
                `${subject.name}: Attendance is close to the required limit. ` +
                `Current attendance: ${percentage.toFixed(1)}%.`;
        }

        if (!alertType) return;

        const notificationKey =
            `attendsafe_${currentUserId}_${subject.id}_${alertType}_${getTodayDate()}`;

        if (localStorage.getItem(notificationKey)) return;

        try {
            new Notification("AttendSafe Attendance Alert", {
                body: message
            });

            localStorage.setItem(notificationKey, "sent");

        } catch (error) {
            console.error("Notification error:", error);
        }
    });
}

// ==========================================
// 25. START APPLICATION
// ==========================================

async function startApplication() {
    if (appStarted) return;
    appStarted = true;

    try {
        if (typeof supabaseClient === "undefined") {
            throw new Error(
                "Supabase client was not initialized. Check index.html."
            );
        }

        if (subjectsList) {
            subjectsList.innerHTML = `
                <div class="empty-state">
                    <h3>Loading AttendSafe...</h3>
                    <p>Please wait while your cloud data is loaded.</p>
                </div>
            `;
        }

        const loaded = await loadSubjectsFromCloud();

        if (!loaded) return;

        await loadProfileFromCloud();

        setupProfileEditing();
        updateFormMode();

        renderDashboard();

        if (subjectForm) {
            subjectForm.addEventListener("submit", addSubject);
        }

        if (subjectsList) {
            subjectsList.addEventListener("click", handleSubjectClick);
            subjectsList.addEventListener("change", handleSubjectChange);
        }

        const logoutBtn = document.getElementById("logoutBtn");

        if (logoutBtn) {
            logoutBtn.addEventListener("click", handleLogout);
        }

    } catch (error) {
        console.error("AttendSafe startup error:", error);

        if (subjectsList) {
            subjectsList.innerHTML = `
                <div class="empty-state">
                    <h3>Unable to load AttendSafe</h3>
                    <p>${escapeHTML(getErrorMessage(error))}</p>
                    <p>Check your internet connection and try refreshing.</p>
                </div>
            `;
        }
    }
}

// ==========================================
// 26. INITIALIZATION
// ==========================================

if (attendanceModeInput) {
    attendanceModeInput.addEventListener("change", updateFormMode);
}

setupExportButtons();
startApplication();
