
/* ==========================================
   ATTENDSAFE 3.1
   Cloud Storage + Student Profile
   Improved Error Handling + Loading States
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

// ==========================================
// 3. HELPER FUNCTIONS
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
// 4. LOAD STUDENT PROFILE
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
// 5. LOAD SUBJECTS FROM SUPABASE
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
        showMessage(
            errorMessage,
            "Required attendance must be between 1 and 100."
        );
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

    const submitButton = subjectForm.querySelector(
        'button[type="submit"]'
    );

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
            const cls = record.status === "Present"
                ? "present"
                : "absent";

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
// 9. DISPLAY SUBJECTS
// ==========================================

function renderSubjects() {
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

        const status = getStatus(
            percentage,
            total,
            subject.required
        );

        const safe = getSafeAbsences(
            attended,
            total,
            subject.required
        );

        const recovery = getRecoveryClasses(
            attended,
            total,
            subject.required
        );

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

                ${dailyTracker}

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
// 10. SUBJECT ACTIONS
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

    if (action === "present" || action === "absent") {
        const dateInput = document.getElementById(`date-${id}`);
        const date = dateInput?.value;

        if (!date || date > getTodayDate()) {
            alert("Select a valid date.");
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

        if (action === "present" || action === "absent") {
            const date = document.getElementById(`date-${id}`).value;

            const status = action === "present"
                ? "present"
                : "absent";

            // Upsert allows correcting an existing attendance record.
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
                existing.status = status === "present"
                    ? "Present"
                    : "Absent";
            } else {
                subject.records.push({
                    date,
                    status: status === "present"
                        ? "Present"
                        : "Absent"
                });
            }

            subject.records.sort((a, b) =>
                a.date.localeCompare(b.date)
            );

            renderDashboard();
        }

    } catch (error) {
        console.error("Subject action error:", error);

        alert("Operation failed: " + getErrorMessage(error));

    } finally {
        // Re-enable only if the original button is still on the page.
        if (button.isConnected) {
            button.disabled = false;
            button.textContent = originalText;
        }
    }
}

// ==========================================
// 11. CHANGE ATTENDANCE MODE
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
// 12. DASHBOARD STATISTICS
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

    overallProgress.style.width =
        `${Math.min(percentage, 100)}%`;

    totalClassesElement.textContent = total;
    presentClassesElement.textContent = attended;
    totalSubjectsElement.textContent = subjects.length;
}

// ==========================================
// 13. RECENT ACTIVITY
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

    activities.sort((a, b) =>
        b.date.localeCompare(a.date)
    );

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
        const cls = item.status === "Present"
            ? "present"
            : "absent";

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
// 14. WEEKLY ANALYTICS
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
            const day = days.find(
                item => item.date === record.date
            );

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
// 15. REFRESH DASHBOARD
// ==========================================

function renderDashboard() {
    renderSubjects();
    renderStatistics();
    renderRecentActivity();
    renderWeeklyChart();
}

// ==========================================
// 16. LOGOUT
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
// 17. EDITABLE STUDENT PROFILE
// ==========================================

function setupProfileEditing() {
    const profileSection = document.getElementById("profile");
    const nameInput = document.getElementById("profileFullName");
    const rollInput = document.getElementById("profileRollNumber");
    const emailInput = document.getElementById("profileEmailInput");

    if (!profileSection || !nameInput || !rollInput || !emailInput) {
        return;
    }

    const actions = document.createElement("div");

    actions.style.cssText = `
        display:flex;
        gap:12px;
        flex-wrap:wrap;
        margin-top:20px;
    `;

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
            showMessage(
                message,
                "Please enter both your name and roll number."
            );
            return;
        }

        if (!currentUserId) {
            showMessage(
                message,
                "Your account could not be identified. Please refresh."
            );
            return;
        }

        saveBtn.disabled = true;
        saveBtn.textContent = "Saving...";

        showMessage(message, "Saving profile...", "success");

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

            // Keep signup metadata in sync as a backup.
            const { error: authError } =
                await supabaseClient.auth.updateUser({
                    data: {
                        full_name: fullName,
                        roll_number: rollNumber
                    }
                });

            if (authError) {
                console.warn(
                    "Profile saved, but metadata update failed:",
                    authError.message
                );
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

            showMessage(
                message,
                "Profile updated successfully!",
                "success"
            );

            setEditing(false);

        } catch (error) {
            console.error("Profile update error:", error);

            showMessage(
                message,
                "Could not save profile: " + getErrorMessage(error)
            );

        } finally {
            saveBtn.disabled = false;
            saveBtn.textContent = "Save Changes";
        }
    });

    // Email is managed by Supabase Auth, not the profile editor.
    emailInput.readOnly = true;
    setEditing(false);
}

// ==========================================
// 18. START APPLICATION
// ==========================================

async function startApplication() {
    try {
        if (typeof supabaseClient === "undefined") {
            throw new Error(
                "Supabase client was not initialized. Check index.html."
            );
        }

        subjectsList.innerHTML = `
            <div class="empty-state">
                <h3>Loading AttendSafe...</h3>
                <p>Please wait while your cloud data is loaded.</p>
            </div>
        `;

        const loaded = await loadSubjectsFromCloud();

        if (!loaded) return;

        await loadProfileFromCloud();

        setupProfileEditing();

        updateFormMode();
        renderDashboard();

        subjectForm.addEventListener("submit", addSubject);

        subjectsList.addEventListener(
            "click",
            handleSubjectClick
        );

        subjectsList.addEventListener(
            "change",
            handleSubjectChange
        );

        const logoutBtn = document.getElementById("logoutBtn");

        if (logoutBtn) {
            logoutBtn.addEventListener("click", handleLogout);
        }

    } catch (error) {
        console.error("AttendSafe startup error:", error);

        subjectsList.innerHTML = `
            <div class="empty-state">
                <h3>Unable to load AttendSafe</h3>
                <p>${escapeHTML(getErrorMessage(error))}</p>
                <p>Check your internet connection and try refreshing.</p>
            </div>
        `;
    }
}

// ==========================================
// 19. EVENT LISTENERS
// ==========================================

if (attendanceModeInput) {
    attendanceModeInput.addEventListener(
        "change",
        updateFormMode
    );
}

startApplication();
