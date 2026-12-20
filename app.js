"use strict";

function updateCurrentDate() {
    const formatter = new Intl.DateTimeFormat("en-AU", {
        timeZone: "Australia/Perth",
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    });

    document.getElementById("current-date").textContent =
        formatter.format(new Date());
}

function showScreen(screenId) {
    if (screenId !== "timesheet" && calendarReturnAfterSave) {
        resetShiftForm();
    }
    if (screenId === "calendar") {
        renderCalendar();
    }

    if (screenId === "settings") {
        renderSettings();
    }

    if (screenId === "reports") {
        renderReports();
    }

    if (screenId === "home") {
        updateCurrentDate();
        updateDashboard();
    }

    document.querySelectorAll(".screen").forEach(screen => {
        screen.hidden = screen.id !== screenId;
        screen.classList.toggle("active", screen.id === screenId);
    });

    document.querySelectorAll(".bottom-nav button").forEach(button => {
        button.classList.toggle(
            "selected",
            button.dataset.screen === screenId
        );
    });

    window.scrollTo(0, 0);

    requestAnimationFrame(() => {
        window.scrollTo(0, 0);
    });
}

function initialiseApp() {
    updateCurrentDate();

    document.querySelectorAll("[data-screen]").forEach(button => {
        button.addEventListener("click", () => {
            showScreen(button.dataset.screen);
        });
    });
}

document.addEventListener("DOMContentLoaded", initialiseApp);

// ========================================
// Shift entry form
// ========================================

// ========================================
// Centralised shift status definitions
// ========================================

const SHIFT_STATUSES = Object.freeze({
    rostered: Object.freeze({
        label: "Rostered",
        paidLeave: false
    }),
    worked: Object.freeze({
        label: "Worked",
        paidLeave: false
    }),
    absent: Object.freeze({
        label: "Absent (unpaid)",
        paidLeave: false
    }),
    public_holiday: Object.freeze({
        label: "Public holiday (paid leave)",
        paidLeave: true
    }),
    annual_leave: Object.freeze({
        label: "Annual leave (paid)",
        paidLeave: true
    }),
    personal_leave: Object.freeze({
        label: "Personal leave (paid)",
        paidLeave: true
    })
});

function isValidShiftStatus(status) {
    return Object.prototype.hasOwnProperty.call(
        SHIFT_STATUSES, status
    );
}

function isPaidLeave(status) {
    return isValidShiftStatus(status) &&
        SHIFT_STATUSES[status].paidLeave;
}

function shiftStatusLabel(status) {
    return isValidShiftStatus(status)
        ? SHIFT_STATUSES[status].label
        : "Unknown status";
}

function isPublicHoliday(shift) {
    return Boolean(
        shift &&
        (shift.status === "public_holiday" ||
         shift.publicHoliday === true)
    );
}

function timeToMinutes(time) {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
}

function formatHours(minutes) {
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    return `${hours}h ${String(remainder).padStart(2, "0")}m`;
}

function perthDate() {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Australia/Perth",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(new Date());
}

function buildShiftForm() {
    document.getElementById("shift-form").innerHTML = `
        <article class="report-card">
            <h3>Add shift</h3>

            <label for="shift-date">Shift date</label>
            <input type="date" id="shift-date"
                   value="${perthDate()}">

            <label for="shift-start">Start time</label>
            <input type="time" id="shift-start" value="07:00">

            <label for="shift-end">Finish time</label>
            <input type="time" id="shift-end" value="14:00">

            <label for="meal-break">Unpaid meal break</label>
            <select id="meal-break">
                <option value="0">No meal break</option>
                <option value="30">30 minutes</option>
            </select>

            <label for="shift-status">Shift status</label>
            <select id="shift-status">
                ${Object.entries(SHIFT_STATUSES)
                    .map(([value, definition]) => `
                        <option value="${value}">
                            ${definition.label}
                        </option>
                    `).join("")}
            </select>

            <label class="public-holiday-option">
                <input type="checkbox" id="shift-public-holiday">
                <span>Public holiday</span>
            </label>

            <p id="public-holiday-note"></p>

            <p id="shift-hours-label">Total paid hours</p>
            <div class="hours" id="shift-total">0h 00m</div>
            <p id="shift-decimal"></p>

            <button class="primary-button"
                    id="save-shift" disabled>
                Save shift
            </button>
        </article>
    `;

    const start = document.getElementById("shift-start");
    const end = document.getElementById("shift-end");
    const meal = document.getElementById("meal-break");
    const status = document.getElementById("shift-status");

    const holiday =
        document.getElementById("shift-public-holiday");

    function updateHolidayOption() {
        const automatic =
            status.value === "public_holiday";

        if (automatic) {
            holiday.checked = true;
        }

        holiday.disabled = automatic;

        document.getElementById(
            "public-holiday-note"
        ).textContent = automatic
            ? "Automatically included as a public holiday."
            : holiday.checked
                ? "Public holiday shift"
                : "";
    }

    function calculateShift(autoBreak = false) {
        updateHolidayOption();
        const duration =
            timeToMinutes(end.value) -
            timeToMinutes(start.value);

        if (status.value === "absent") {
            meal.value = "0";
            meal.disabled = true;
        } else {
            meal.disabled = false;

            if (autoBreak) {
                meal.value = duration > 300 ? "30" : "0";
            }
        }

        const paid = status.value === "absent"
            ? 0
            : duration - Number(meal.value);

        const valid = Number.isFinite(duration) &&
                      duration > 0 && paid >= 0;

        document.getElementById("shift-hours-label").textContent =
            isPaidLeave(status.value)
                ? "Paid leave hours"
                : status.value === "rostered"
                    ? "Projected paid hours"
                    : "Total paid hours";

        document.getElementById("shift-total").textContent =
            valid ? formatHours(paid) : "Invalid shift";

        document.getElementById("shift-decimal").textContent =
            valid ? `${(paid / 60).toFixed(2)} decimal hours` : "";
    }

    start.addEventListener("input", () => calculateShift(true));
    end.addEventListener("input", () => calculateShift(true));
    meal.addEventListener("change", () => calculateShift());
    status.addEventListener("change", () => {
        const wasAbsent = meal.disabled;
        calculateShift(wasAbsent);
    });

    holiday.addEventListener(
        "change", updateHolidayOption
    );

    calculateShift(true);
}

document.addEventListener("DOMContentLoaded", buildShiftForm);

// ========================================
// Shift storage
// ========================================

const STORAGE_KEY = "timesheetPiePreview.shifts";
let editingDate = null;

function loadShifts() {
    return JSON.parse(
        localStorage.getItem(STORAGE_KEY) || "[]"
    );
}

function saveShifts(shifts) {
    const futureWorked = shifts.find(shift =>
        shift.status === "worked" &&
        shift.date > perthDate()
    );

    if (futureWorked) {
        throw new Error(
            "Future shifts cannot be recorded as worked."
        );
    }

    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(shifts)
    );
}

function renderShifts() {
    const shifts = loadShifts();
    const list = document.getElementById("shift-list");

    list.innerHTML = "<h2>Saved shifts</h2>";

    if (shifts.length === 0) {
        list.innerHTML += "<p>No shifts recorded yet.</p>";
        return;
    }

    shifts.sort((a, b) => b.date.localeCompare(a.date));

    shifts.forEach(shift => {
        const card = document.createElement("article");
        card.className = "report-card";

        const date = new Date(shift.date + "T12:00:00");

        card.innerHTML = `
            <h3>${date.toLocaleDateString("en-AU", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric"
            })}</h3>

            <p>${shift.start} – ${shift.end}</p>
            <p>Unpaid break: ${shift.meal} minutes</p>
            <p>Status: ${shiftStatusLabel(shift.status)}</p>
            ${isPublicHoliday(shift) &&
              shift.status !== "public_holiday"
                ? '<p class="calendar-status status-public_holiday">Public holiday</p>'
                : ""}

            <div class="hours">
                ${formatHours(shift.paid)}
            </div>
        `;

        if (shift.status === "rostered") {
            const confirmButton = document.createElement("button");
            confirmButton.className = "primary-button";
            confirmButton.textContent = "✓ Confirm as worked";
            confirmButton.onclick = () => confirmShift(shift.date);
            card.appendChild(confirmButton);
        }

        const actions = document.createElement("div");
        actions.className = "shift-actions";

        const editButton = document.createElement("button");
        editButton.textContent = "Edit";
        editButton.onclick = () => editShift(shift.date);

        const deleteButton = document.createElement("button");
        deleteButton.textContent = "Delete";
        deleteButton.className = "delete-button";
        deleteButton.onclick = () => deleteShift(shift.date);

        actions.append(editButton, deleteButton);
        card.appendChild(actions);
        list.appendChild(card);
    });
}

function enableShiftSaving() {
    const button = document.getElementById("save-shift");
    button.disabled = false;

    button.addEventListener("click", () => {
        const date = document.getElementById("shift-date").value;
        const start = document.getElementById("shift-start").value;
        const end = document.getElementById("shift-end").value;
        const meal = Number(
            document.getElementById("meal-break").value
        );
        const status =
            document.getElementById("shift-status").value;

        const publicHoliday =
            status === "public_holiday" ||
            document.getElementById(
                "shift-public-holiday"
            ).checked;

        const duration =
            timeToMinutes(end) - timeToMinutes(start);

        const paid = status === "absent"
            ? 0
            : duration - meal;

        if (!date || !start || !end ||
            !isValidShiftStatus(status) ||
            !Number.isFinite(duration) ||
            duration <= 0 || paid < 0) {
            alert("Please enter a valid shift.");
            return;
        }

        const shifts = loadShifts();

        if (shifts.some(shift =>
            shift.date === date && shift.date !== editingDate)) {
            alert("A shift already exists for this date.");
            return;
        }

        const previous = shifts.find(
            shift => shift.date === editingDate
        );

        const record = {
            date,
            start,
            end,
            meal,
            status,
            paid,
            publicHoliday,
            roster: previous ? previous.roster : {
                start,
                end,
                meal: status === "absent"
                    ? (duration > 300 ? 30 : 0)
                    : meal
            }
        };

        if (previous) {
            shifts[shifts.indexOf(previous)] = record;
        } else {
            shifts.push(record);
        }

        try {
            saveShifts(shifts);
            renderShifts();
            const returnToCalendar = calendarReturnAfterSave;
            resetShiftForm();

            if (returnToCalendar) {
                calendarSelectedDate = date;
                calendarMonth = date.slice(0, 7);
                showScreen("calendar");
            }

            alert("Shift saved successfully.");
        } catch (error) {
            alert("Unable to save shift: " + error.message);
        }
    });

    renderShifts();
}

document.addEventListener(
    "DOMContentLoaded",
    enableShiftSaving
);

// ========================================
// Manage saved shifts
// ========================================

function confirmShift(date) {
    if (date > perthDate()) {
        alert("You cannot confirm a future shift as worked.");
        return;
    }

    const shifts = loadShifts();
    const shift = shifts.find(s => s.date === date);

    if (!shift || shift.status !== "rostered") return;

    shift.status = "worked";
    saveShifts(shifts);
    renderShifts();
}

function editShift(date) {
    const shift = loadShifts().find(s => s.date === date);

    if (!shift) return;

    editingDate = date;

    document.getElementById("shift-date").value = shift.date;
    document.getElementById("shift-date").disabled = true;
    document.getElementById("shift-start").value = shift.start;
    document.getElementById("shift-end").value = shift.end;
    document.getElementById("shift-status").value = shift.status;

    document.getElementById(
        "shift-public-holiday"
    ).checked = isPublicHoliday(shift);

    document.getElementById("shift-status").dispatchEvent(
        new Event("change")
    );

    document.getElementById("meal-break").value = shift.meal;
    document.getElementById("meal-break").dispatchEvent(
        new Event("change")
    );

    document.getElementById("save-shift").textContent =
        "Save changes";

    document.querySelector("#shift-form h3").textContent =
        "Edit shift";

    if (!document.getElementById("cancel-edit")) {
        const cancel = document.createElement("button");
        cancel.id = "cancel-edit";
        cancel.className = "secondary-button";
        cancel.textContent = "Cancel editing";
        cancel.onclick = cancelShiftForm;

        document.getElementById("save-shift").after(cancel);
    }

    showScreen("timesheet");
}

function resetShiftForm() {
    calendarReturnAfterSave = false;
    editingDate = null;

    document.getElementById("shift-date").disabled = false;
    document.getElementById("shift-date").value = perthDate();
    document.getElementById("shift-start").value = "07:00";
    document.getElementById("shift-end").value = "14:00";
    document.getElementById("meal-break").value = "30";
    document.getElementById("shift-status").value = "rostered";

    document.getElementById(
        "shift-public-holiday"
    ).checked = false;

    document.getElementById("shift-status").dispatchEvent(
        new Event("change")
    );

    document.getElementById("save-shift").textContent =
        "Save shift";

    document.querySelector("#shift-form h3").textContent =
        "Add shift";

    document.getElementById("cancel-edit")?.remove();
}

function deleteShift(date) {
    if (!confirm("Delete this shift? This cannot be undone.")) {
        return;
    }

    saveShifts(loadShifts().filter(s => s.date !== date));

    if (editingDate === date) {
        resetShiftForm();
    }

    renderShifts();
}

// ========================================
// Reporting calculations
// ========================================

const CENTRELINK_ANCHOR = "2026-12-07";

function addDays(date, days) {
    const d = new Date(date + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
}

function daysBetween(start, end) {
    return Math.round(
        (Date.parse(end) - Date.parse(start)) / 86400000
    );
}

function weekStart(date, firstDay = 1) {
    const d = new Date(date + "T12:00:00Z");
    const offset = (d.getUTCDay() - firstDay + 7) % 7;
    return addDays(date, -offset);
}

function shortDate(date) {
    return new Date(date + "T12:00:00Z")
        .toLocaleDateString("en-AU", {
            day: "numeric",
            month: "short",
            timeZone: "UTC"
        });
}

function formatPeriod(start, end) {
    return `${shortDate(start)} – ${shortDate(end)}`;
}

function reportableMinutes(shift, type) {
    if (!shift) return 0;

    if (!["woolworths", "centrelink", "apm"].includes(type)) {
        throw new Error("Unsupported report type: " + type);
    }

    if (shift.status === "worked" ||
        isPaidLeave(shift.status)) {
        return shift.paid;
    }

    if (shift.status === "rostered" && type === "apm") {
        return shift.paid;
    }

    return 0;
}

function reportableTotal(totals, type) {
    if (!["woolworths", "centrelink", "apm"].includes(type)) {
        throw new Error("Unsupported report type: " + type);
    }

    return totals.worked + totals.paidLeave +
        (type === "apm" ? totals.rostered : 0);
}

function sumPeriod(start, end) {
    const totals = {
        worked: 0,
        rostered: 0,
        paidLeave: 0,
        publicHolidayLeave: 0,
        annualLeave: 0,
        personalLeave: 0,
        publicHolidayWorked: 0
    };

    loadShifts().forEach(shift => {
        if (shift.date < start || shift.date > end) return;

        if (shift.status === "worked") {
            totals.worked += shift.paid;

            if (isPublicHoliday(shift)) {
                totals.publicHolidayWorked += shift.paid;
            }
        } else if (shift.status === "rostered") {
            totals.rostered += shift.paid;
        } else if (isPaidLeave(shift.status)) {
            totals.paidLeave += shift.paid;

            if (shift.status === "public_holiday") {
                totals.publicHolidayLeave += shift.paid;
            } else if (shift.status === "annual_leave") {
                totals.annualLeave += shift.paid;
            } else if (shift.status === "personal_leave") {
                totals.personalLeave += shift.paid;
            }
        }
    });

    return totals;
}

function centrelinkBreakdown(totals) {
    const rows = [
        "Actual worked: " + formatHours(totals.worked)
    ];

    if (totals.paidLeave === 0) {
        rows.push("Paid leave: " + formatHours(0));
    }

    if (totals.publicHolidayLeave > 0) {
        rows.push(
            "Public holiday paid leave: " +
            formatHours(totals.publicHolidayLeave)
        );
    }

    if (totals.annualLeave > 0) {
        rows.push(
            "Annual leave: " +
            formatHours(totals.annualLeave)
        );
    }

    if (totals.personalLeave > 0) {
        rows.push(
            "Personal leave: " +
            formatHours(totals.personalLeave)
        );
    }

    return rows;
}

function renderCentrelinkBreakdown(id, totals) {
    const container = document.getElementById(id);

    container.replaceChildren();

    centrelinkBreakdown(totals).forEach(line => {
        const row = document.createElement("div");
        row.textContent = line;
        container.appendChild(row);
    });
}

function displayHours(id, minutes) {
    document.getElementById(id).textContent =
        formatHours(minutes);
}

function updateDashboard() {
    renderDashboardStatuses();
    const today = perthDate();

    // Woolworths: Monday to Sunday

    const woolStart = weekStart(today, 1);
    const woolEnd = addDays(woolStart, 6);
    const wool = sumPeriod(woolStart, woolEnd);

    displayHours(
        "woolworths-hours",
        reportableTotal(wool, "woolworths")
    );

    document.getElementById("woolworths-breakdown").textContent =
        formatHours(
            wool.worked - wool.publicHolidayWorked
        ) + " ordinary worked | " +
        formatHours(wool.publicHolidayWorked) +
        " public holiday worked | " +
        formatHours(wool.paidLeave) + " paid leave";

    document.getElementById("woolworths-period").textContent =
        formatPeriod(woolStart, woolEnd);

    // Centrelink: two Monday-Sunday weeks

    const elapsed = daysBetween(CENTRELINK_ANCHOR, today);
    const cycle = Math.ceil(elapsed / 14);

    const reportDate = addDays(
        CENTRELINK_ANCHOR, cycle * 14
    );

    const clStart = addDays(reportDate, -14);
    const clWeek1End = addDays(clStart, 6);
    const clWeek2Start = addDays(clStart, 7);
    const clEnd = addDays(reportDate, -1);

    const clWeek1 = sumPeriod(clStart, clWeek1End);
    const clWeek2 = sumPeriod(clWeek2Start, clEnd);

    document.getElementById("centrelink-week1-label").textContent =
        "Week 1 (" + formatPeriod(clStart, clWeek1End) + ")";

    document.getElementById("centrelink-week2-label").textContent =
        "Week 2 (" + formatPeriod(clWeek2Start, clEnd) + ")";

    displayHours(
        "centrelink-week1",
        reportableTotal(clWeek1, "centrelink")
    );

    renderCentrelinkBreakdown(
        "centrelink-week1-breakdown", clWeek1
    );
    displayHours(
        "centrelink-week2",
        reportableTotal(clWeek2, "centrelink")
    );

    renderCentrelinkBreakdown(
        "centrelink-week2-breakdown", clWeek2
    );

    displayHours(
        "centrelink-total",
        reportableTotal(clWeek1, "centrelink") +
        reportableTotal(clWeek2, "centrelink")
    );

    document.getElementById("centrelink-period").textContent =
        formatPeriod(clStart, clEnd) +
        " | Report " + shortDate(reportDate);

    // APM: Thursday to Wednesday

    const apmStart = weekStart(today, 4);
    const apmEnd = addDays(apmStart, 6);
    const apm = sumPeriod(apmStart, apmEnd);

    displayHours(
        "apm-hours",
        reportableTotal(apm, "apm")
    );

    document.getElementById("apm-period").textContent =
        formatPeriod(apmStart, apmEnd);

    document.getElementById("apm-breakdown").textContent =
        formatHours(apm.worked) + " worked | " +
        formatHours(apm.paidLeave) + " paid leave | " +
        formatHours(apm.rostered) + " rostered";
}

document.addEventListener(
    "DOMContentLoaded",
    updateDashboard
);

// ========================================
// Historical reports
// ========================================

let reportType = "woolworths";
let reportOffset = 0;

function getReportPeriod() {
    const today = perthDate();
    let start;
    let length = 7;

    if (reportType === "centrelink") {
        length = 14;

        const elapsed = daysBetween(
            CENTRELINK_ANCHOR, today
        );

        const cycle = Math.ceil(elapsed / 14);

        start = addDays(
            CENTRELINK_ANCHOR,
            cycle * 14 - 14
        );

    } else if (reportType === "apm") {
        start = weekStart(today, 4);

    } else {
        start = weekStart(today, 1);
    }

    start = addDays(start, reportOffset * length);

    return {
        start,
        end: addDays(start, length - 1),
        length
    };
}

function reportDateLabel(date) {
    return new Date(date + "T12:00:00Z")
        .toLocaleDateString("en-AU", {
            weekday: "short",
            day: "numeric",
            month: "short",
            timeZone: "UTC"
        });
}

function reportFullDate(date) {
    return new Date(date + "T12:00:00Z")
        .toLocaleDateString("en-AU", {
            day: "numeric",
            month: "short",
            year: "numeric",
            timeZone: "UTC"
        });
}

function reportHours(label, minutes) {
    return `
        <p>${label}</p>
        <div class="hours">${formatHours(minutes)}</div>
        <p>${(minutes / 60).toFixed(2)} decimal hours</p>
    `;
}

function renderReports() {
    const container =
        document.getElementById("report-content");

    const period = getReportPeriod();

    const totals = sumPeriod(
        period.start, period.end
    );

    let summary = "";

    if (reportType === "centrelink") {
        const week1End = addDays(period.start, 6);
        const week2Start = addDays(period.start, 7);

        const week1 = sumPeriod(
            period.start, week1End
        );

        const week2 = sumPeriod(
            week2Start, period.end
        );

        summary = `
            <p>Reporting date:
                ${reportFullDate(addDays(period.end, 1))}
            </p>

            <hr>
            <div class="centrelink-week-summary">
            ${reportHours(
                "Week 1 (" +
                formatPeriod(period.start, week1End) + ")",
                reportableTotal(week1, "centrelink")
            )}

            <p>Combined paid hours</p>
            ${centrelinkBreakdown(week1)
                .map(line => `<p>${line}</p>`)
                .join("")}
            </div>

            <hr>
            <div class="centrelink-week-summary">
            ${reportHours(
                "Week 2 (" +
                formatPeriod(week2Start, period.end) + ")",
                reportableTotal(week2, "centrelink")
            )}

            <p>Combined paid hours</p>
            ${centrelinkBreakdown(week2)
                .map(line => `<p>${line}</p>`)
                .join("")}
            </div>

            <hr>

            <div class="centrelink-week-summary">
            ${reportHours(
                "Fortnightly combined paid hours",
                reportableTotal(totals, "centrelink")
            )}

            ${centrelinkBreakdown(totals)
                .map(line => `<p>${line}</p>`)
                .join("")}
            </div>

            <p class="settings-note">
                Combined hours include paid leave.
                Confirm which leave hours Centrelink
                requires you to report.
            </p>
        `;

    } else if (reportType === "apm") {
        summary = `
            ${reportHours(
                "Total reportable hours",
                reportableTotal(totals, "apm")
            )}

            <p>Worked: ${formatHours(totals.worked)}</p>
            <p>Paid leave: ${formatHours(totals.paidLeave)}</p>
            <p>Rostered: ${formatHours(totals.rostered)}</p>
        `;

    } else {
        summary = `
            ${reportHours(
                "Total paid hours",
                reportableTotal(totals, "woolworths")
            )}

            <p>Ordinary hours worked:
                ${formatHours(
                    totals.worked - totals.publicHolidayWorked
                )}
            </p>

            <p class="calendar-status status-public_holiday">
                Public holiday hours worked:
                ${formatHours(totals.publicHolidayWorked)}
            </p>

            <p>Paid leave: ${formatHours(totals.paidLeave)}</p>

            <hr>

            <p>Actual hours worked:
                ${formatHours(totals.worked)}
            </p>

            <p>Payday:
                ${reportFullDate(addDays(period.end, 2))}
            </p>
        `;
    }

    const shifts = loadShifts();
    let dailyRows = "";

    for (let i = 0; i < period.length; i++) {
        const date = addDays(period.start, i);
        const shift = shifts.find(s => s.date === date);

        let hours = "—";
        let status = "No shift recorded";

        if (shift) {
            status = shiftStatusLabel(shift.status);

            hours = formatHours(
                reportableMinutes(shift, reportType)
            );

            if (shift.status === "rostered" &&
                reportType !== "apm") {
                status = "Rostered — not included";
            }

            if (isPublicHoliday(shift) &&
                shift.status !== "public_holiday") {
                status += " | Public holiday";
            }
        }

        dailyRows += `
            <div class="daily-row">
                <div>
                    <strong>${reportDateLabel(date)}</strong>
                    <small>${status}</small>
                </div>
                <strong>${hours}</strong>
            </div>
        `;
    }

    const periodLabel = reportOffset === 0
        ? "Current period"
        : reportOffset < 0
            ? `${Math.abs(reportOffset)} period(s) earlier`
            : `${reportOffset} period(s) ahead`;

    container.innerHTML = `
        <div class="report-tabs">
            <button data-report="woolworths">
                Woolworths
            </button>
            <button data-report="centrelink">
                Centrelink
            </button>
            <button data-report="apm">
                APM
            </button>
        </div>

        <article class="report-card">
            <div class="period-navigation">
                <button id="previous-period"
                        aria-label="Previous period">❮</button>

                <div>
                    <strong>
                        ${reportFullDate(period.start)}
                        –
                        ${reportFullDate(period.end)}
                    </strong>
                    <p>${periodLabel}</p>
                </div>

                <button id="next-period"
                        aria-label="Next period">❯</button>
            </div>

            <hr>

            ${summary}
        </article>

        <div id="report-warnings"></div>
        <div id="completion-content"></div>

        <article class="report-card">
            <h3>Daily breakdown</h3>
            ${dailyRows}
        </article>

        <button class="secondary-button"
                id="current-period">
            Return to current period
        </button>
    `;

    renderReportWarnings(period);
    renderCompletion(period);

    container.querySelectorAll("[data-report]")
        .forEach(button => {

            button.classList.toggle(
                "selected",
                button.dataset.report === reportType
            );

            button.onclick = () => {
                reportType = button.dataset.report;
                reportOffset = 0;
                renderReports();
            };
        });

    document.getElementById("previous-period").onclick =
        () => {
            reportOffset--;
            renderReports();
        };

    document.getElementById("next-period").onclick =
        () => {
            reportOffset++;
            renderReports();
        };

    document.getElementById("current-period").onclick =
        () => {
            reportOffset = 0;
            renderReports();
        };
}


// ========================================
// Reporting completion tracking
// ========================================

const COMPLETION_KEY = "timesheetPiePreview.completions";

function loadCompletions() {
    return JSON.parse(
        localStorage.getItem(COMPLETION_KEY) || "{}"
    );
}

function saveCompletions(records) {
    localStorage.setItem(
        COMPLETION_KEY,
        JSON.stringify(records)
    );
}

function reportCompletionKey(period) {
    return reportType + ":" + period.start;
}

function reportSignature(period) {
    const shifts = loadShifts();

    const dailyHours = [];

    for (let i = 0; i < period.length; i++) {
        const date = addDays(period.start, i);
        const shift = shifts.find(s => s.date === date);

        dailyHours.push(
            reportableMinutes(shift, reportType)
        );
    }

    return JSON.stringify(dailyHours);
}

function publicHolidaySignature(period) {
    const shifts = loadShifts();
    const dailyHours = [];

    for (let i = 0; i < period.length; i++) {
        const date = addDays(period.start, i);
        const shift = shifts.find(s => s.date === date);

        dailyHours.push(
            shift &&
            shift.status === "worked" &&
            isPublicHoliday(shift)
                ? shift.paid
                : 0
        );
    }

    return JSON.stringify(dailyHours);
}

function completionMatches(record, period) {
    if (!record ||
        record.signature !== reportSignature(period)) {
        return false;
    }

    if (reportType !== "woolworths") {
        return true;
    }

    const previousHolidaySignature =
        record.holidaySignature ??
        JSON.stringify(Array(period.length).fill(0));

    return previousHolidaySignature ===
        publicHolidaySignature(period);
}

function renderCompletion(period) {
    const container =
        document.getElementById("completion-content");

    const records = loadCompletions();
    const key = reportCompletionKey(period);
    const record = records[key];

    const completed = completionMatches(record, period);

    const needsReview = Boolean(
        record && !completed
    );

    const label = reportType === "woolworths"
        ? "Payslip checked and verified"
        : "Hours reported";

    let message;
    let statusClass;

    if (needsReview) {
        message = reportType === "woolworths"
            ? "Hours or public holiday classification have changed since completion. Review required."
            : "Hours have changed since completion. Review required.";
        statusClass = "completion-warning";

    } else if (completed) {
        message = "Completed on " +
            reportFullDate(record.completedDate);
        statusClass = "completion-success";

    } else {
        message = reportType === "woolworths"
            ? "Awaiting payslip verification"
            : "Not yet reported";

        statusClass = "completion-pending";
    }

    container.innerHTML = `
        <article class="report-card">
            <h3>Completion status</h3>

            <label class="completion-label">
                <input type="checkbox"
                       id="report-completed"
                       ${completed ? "checked" : ""}>
                <span>${label}</span>
            </label>

            <p class="${statusClass}">
                ${message}
            </p>

            ${needsReview ? `
                <p>Previously completed:
                    ${reportFullDate(record.completedDate)}
                </p>
            ` : ""}
        </article>
    `;

    document.getElementById("report-completed")
        .addEventListener("change", event => {

            const updated = loadCompletions();

            if (event.target.checked &&
                !allowReportCompletion(period)) {
                event.target.checked = false;
                return;
            }

            if (event.target.checked) {
                updated[key] = {
                    completedDate: perthDate(),
                    signature: reportSignature(period)
                };

                if (reportType === "woolworths") {
                    updated[key].holidaySignature =
                        publicHolidaySignature(period);
                }

            } else {
                delete updated[key];
            }

            saveCompletions(updated);
            renderCompletion(period);
        });
}


// ========================================
// Backup, restore and settings
// ========================================

const BACKUP_DATE_KEY = "timesheetPiePreview.lastBackup";

function exportBackup() {
    const backup = {
        application: "Timesheet Pie",
        version: 1,
        exportedAt: new Date().toISOString(),
        shifts: loadShifts(),
        completions: loadCompletions()
    };

    const blob = new Blob(
        [JSON.stringify(backup, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download =
        "TimesheetPie-Backup-" + perthDate() + ".json";

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);

    localStorage.setItem(
        BACKUP_DATE_KEY, perthDate()
    );

    renderSettings();
}

function validBackupDate(date) {
    if (typeof date !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return false;
    }

    const parsed = new Date(date + "T12:00:00Z");

    return !Number.isNaN(parsed.getTime()) &&
        parsed.toISOString().slice(0, 10) === date;
}

function validBackupTime(time) {
    return typeof time === "string" &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
}

function validBackupShift(shift) {
    if (!shift ||
        !validBackupDate(shift.date) ||
        !validBackupTime(shift.start) ||
        !validBackupTime(shift.end) ||
        !isValidShiftStatus(shift.status) ||
        ![0, 30].includes(shift.meal) ||
        !Number.isInteger(shift.paid) ||
        shift.paid < 0) {
        return false;
    }

    const duration =
        timeToMinutes(shift.end) -
        timeToMinutes(shift.start);

    if (duration <= 0) return false;

    const expected = shift.status === "absent"
        ? 0
        : duration - shift.meal;

    if (shift.paid !== expected) return false;

    if (shift.status === "absent" &&
        shift.meal !== 0) return false;

    if (Object.prototype.hasOwnProperty.call(
        shift, "publicHoliday"
    ) && typeof shift.publicHoliday !== "boolean") {
        return false;
    }

    const roster = shift.roster;

    return Boolean(
        roster &&
        validBackupTime(roster.start) &&
        validBackupTime(roster.end) &&
        [0, 30].includes(roster.meal) &&
        timeToMinutes(roster.end) >
            timeToMinutes(roster.start) &&
        timeToMinutes(roster.end) -
            timeToMinutes(roster.start) >= roster.meal
    );
}

function validBackupCompletion(key, record) {
    const match = key.match(
        /^(woolworths|centrelink|apm):(\d{4}-\d{2}-\d{2})$/
    );

    if (!match ||
        !validBackupDate(match[2]) ||
        !record ||
        !validBackupDate(record.completedDate) ||
        typeof record.signature !== "string") {
        return false;
    }

    try {
        const hours = JSON.parse(record.signature);
        const length = match[1] === "centrelink"
            ? 14 : 7;

        if (Object.prototype.hasOwnProperty.call(
            record, "holidaySignature"
        )) {
            if (match[1] !== "woolworths" ||
                typeof record.holidaySignature !== "string") {
                return false;
            }

            const holidayHours =
                JSON.parse(record.holidaySignature);

            if (!Array.isArray(holidayHours) ||
                holidayHours.length !== length ||
                !holidayHours.every((n, i) =>
                    Number.isInteger(n) &&
                    n >= 0 &&
                    n < 1440 &&
                    n <= hours[i]
                )) {
                return false;
            }
        }

        return Array.isArray(hours) &&
            hours.length === length &&
            hours.every(n =>
                Number.isInteger(n) &&
                n >= 0 && n < 1440
            );

    } catch {
        return false;
    }
}

function validateBackup(backup) {
    if (!backup ||
        backup.application !== "Timesheet Pie" ||
        backup.version !== 1 ||
        !Array.isArray(backup.shifts) ||
        !backup.completions ||
        typeof backup.completions !== "object" ||
        Array.isArray(backup.completions)) {
        return false;
    }

    if (!backup.shifts.every(validBackupShift)) {
        return false;
    }

    const dates = backup.shifts.map(s => s.date);

    if (new Set(dates).size !== dates.length) {
        return false;
    }

    return Object.entries(backup.completions)
        .every(([key, record]) =>
            validBackupCompletion(key, record)
        );
}

async function restoreBackup(file) {
    let backup;

    try {
        backup = JSON.parse(await file.text());

        if (!validateBackup(backup)) {
            throw new Error("Invalid backup");
        }

    } catch {
        alert(
            "Invalid or incompatible Timesheet Pie backup. " +
            "Your existing records have not been changed."
        );
        return;
    }

    const confirmed = confirm(
        "Restore this backup?\n\n" +
        "Shifts: " + backup.shifts.length + "\n" +
        "Report records: " +
        Object.keys(backup.completions).length +
        "\n\nThis will replace all existing records."
    );

    if (!confirmed) return;

    const oldShifts = loadShifts();
    const oldCompletions = loadCompletions();

    try {
        saveShifts(backup.shifts);
        saveCompletions(backup.completions);

    } catch {
        try {
            saveShifts(oldShifts);
            saveCompletions(oldCompletions);
        } catch {
            alert(
                "Storage error. Check your records " +
                "before continuing."
            );
            return;
        }

        alert("Restore failed. Previous records restored.");
        return;
    }

    resetShiftForm();
    renderShifts();
    updateDashboard();
    renderSettings();

    alert("Backup restored successfully.");
}

function clearAllData() {
    const confirmed = confirm(
        "Delete ALL shifts and reporting records?\n\n" +
        "Make sure you have exported a backup first."
    );

    if (!confirmed) return;

    const answer = prompt(
        "Type DELETE to permanently clear all records."
    );

    if (answer !== "DELETE") return;

    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(COMPLETION_KEY);
    localStorage.removeItem(BACKUP_DATE_KEY);

    resetShiftForm();
    renderShifts();
    updateDashboard();
    renderSettings();

    alert("All Timesheet Pie records cleared.");
}

function renderSettings() {
    const container =
        document.getElementById("settings-content");

    const shifts = loadShifts();
    const completions = loadCompletions();

    const lastBackup =
        localStorage.getItem(BACKUP_DATE_KEY);

    container.innerHTML = `
        <article class="report-card">
            <h3>Data storage</h3>

            <div class="settings-row">
                <span>Saved shifts</span>
                <strong>${shifts.length}</strong>
            </div>

            <div class="settings-row">
                <span>Report completion records</span>
                <strong>
                    ${Object.keys(completions).length}
                </strong>
            </div>

            <div class="settings-row">
                <span>Last backup export</span>
                <strong>
                    ${validBackupDate(lastBackup)
                        ? reportFullDate(lastBackup)
                        : "Never"}
                </strong>
            </div>
        </article>

        <article class="report-card">
            <h3>Backup and restore</h3>

            <button class="primary-button settings-button"
                    id="export-backup">
                Export backup
            </button>

            <button class="secondary-button settings-button"
                    id="restore-backup">
                Restore from backup
            </button>

            <input type="file"
                   id="backup-file"
                   accept=".json,application/json"
                   hidden>

            <p class="settings-note">
                Backups include all shifts, original
                rosters and report completion records.
            </p>

            <p class="settings-note">
                Backups containing paid leave or public
                holiday information require Timesheet Pie
                v1.2.0 or later for full compatibility.
                Earlier backups remain supported.
            </p>
        </article>

        <article class="report-card">
            <h3>Reporting settings</h3>

            <p class="settings-note">
                Centrelink cycle reference
            </p>
            <strong>
                ${reportFullDate(CENTRELINK_ANCHOR)}
            </strong>

            <hr>

            <p class="settings-note">Time zone</p>
            <strong>Australia/Perth (AWST)</strong>

            <hr>

            <p class="settings-note">
                Automatic meal break
            </p>
            <strong>
                30 minutes for shifts over 5 hours
            </strong>
        </article>

        <article class="report-card">
            <h3>Data management</h3>

            <button class="delete-button settings-button"
                    id="clear-all-data">
                Clear all data
            </button>

            <p class="settings-note">
                Requires confirmation before
                deleting records.
            </p>
        </article>

        <p class="app-version">
            🥧 Timesheet Pie · Version 1.2.0-rc1 (Preview)
        </p>
    `;

    document.getElementById("export-backup")
        .onclick = exportBackup;

    document.getElementById("restore-backup")
        .onclick = () => {
            document.getElementById("backup-file").click();
        };

    document.getElementById("backup-file")
        .onchange = async event => {
            const file = event.target.files[0];
            if (file) await restoreBackup(file);
            event.target.value = "";
        };

    document.getElementById("clear-all-data")
        .onclick = clearAllData;
}


// ========================================
// Final validation safeguards
// ========================================

function unconfirmedShifts(period) {
    return loadShifts().filter(shift =>
        shift.date >= period.start &&
        shift.date <= period.end &&
        shift.status === "rostered"
    );
}

function renderReportWarnings(period) {
    const container =
        document.getElementById("report-warnings");

    const today = perthDate();
    const pending = unconfirmedShifts(period);

    const overdue = pending.filter(
        shift => shift.date < today
    );

    const upcoming = pending.filter(
        shift => shift.date >= today
    );

    let warnings = [];

    if (overdue.length > 0) {
        warnings.push(
            `${overdue.length} past rostered shift(s) ` +
            `have not been confirmed.`
        );
    }

    if (reportType !== "apm" && upcoming.length > 0) {
        warnings.push(
            `${upcoming.length} rostered shift(s) ` +
            `are not included in this report.`
        );
    }

    if (reportType === "apm" && upcoming.length > 0) {
        warnings.push(
            "This report includes projected rostered hours."
        );
    }

    if (period.end >= today && reportType !== "apm") {
        warnings.push(
            "This reporting period has not yet ended."
        );
    }

    container.innerHTML = warnings.length
        ? `
            <article class="report-card warning-card">
                <h3>⚠ Reporting notes</h3>
                ${warnings.map(w => `<p>${w}</p>`).join("")}
            </article>
        `
        : "";
}

function allowReportCompletion(period) {
    const pending = unconfirmedShifts(period);

    if (reportType !== "apm") {
        if (pending.length > 0) {
            alert(
                "This report contains unconfirmed shifts. " +
                "Confirm the worked hours or record an " +
                "absence before completing the report."
            );

            return false;
        }

        if (period.end >= perthDate()) {
            return confirm(
                "This reporting period has not yet ended.\n\n" +
                "Are you sure you want to mark it complete?"
            );
        }
    }

    if (reportType === "apm") {
        const overdue = pending.filter(
            shift => shift.date < perthDate()
        );

        if (overdue.length > 0) {
            return confirm(
                "This report includes past unconfirmed " +
                "rostered shifts.\n\n" +
                "Are you sure these hours are correct?"
            );
        }
    }

    return true;
}


// ========================================
// Dashboard completion indicators
// ========================================

function dashboardReportPeriod(type, offset = 0) {
    const previousType = reportType;
    const previousOffset = reportOffset;

    try {
        reportType = type;
        reportOffset = offset;

        return getReportPeriod();

    } finally {
        reportType = previousType;
        reportOffset = previousOffset;
    }
}

function dashboardReportStatus(type, period) {
    const previousType = reportType;

    try {
        reportType = type;

        const records = loadCompletions();
        const key = reportCompletionKey(period);
        const record = records[key];

        if (!record) return "pending";

        return completionMatches(record, period)
            ? "completed"
            : "review";

    } finally {
        reportType = previousType;
    }
}

function dashboardDueDate(type, period) {
    return addDays(
        period.end,
        type === "woolworths" ? 2 : 1
    );
}

function dashboardStatusText(type, status) {
    if (status === "completed") {
        return type === "woolworths"
            ? "✓ Payslip verified"
            : "✓ Reporting completed";
    }

    if (status === "review") {
        return "⚠ Hours changed — review required";
    }

    return type === "woolworths"
        ? "Awaiting payslip verification"
        : "Not yet reported";
}

function openDashboardReport(type, offset) {
    reportType = type;
    reportOffset = offset;
    showScreen("reports");
}

function renderDashboardStatuses() {
    const types = [
        "woolworths",
        "centrelink",
        "apm"
    ];

    for (const type of types) {
        const container =
            document.getElementById(type + "-dashboard-status");

        if (!container) continue;

        const period = dashboardReportPeriod(type);

        const status = dashboardReportStatus(
            type, period
        );

        const due = dashboardDueDate(type, period);

        const dueLabel = type === "woolworths"
            ? "Payday"
            : "Reporting date";

        container.innerHTML = `
            <div class="dashboard-status ${status}">
                ${dashboardStatusText(type, status)}
            </div>

            <p class="dashboard-due">
                ${dueLabel}: ${reportDateLabel(due)}
            </p>

            <button class="secondary-button"
                    id="${type}-view-report">
                View report
            </button>
        `;

        document.getElementById(type + "-view-report")
            .onclick = () => openDashboardReport(type, 0);
    }

    renderOutstandingReports();
}

function renderOutstandingReports() {
    const container =
        document.getElementById("outstanding-reports");

    const shifts = loadShifts();
    const completions = loadCompletions();

    const dates = [
        ...shifts.map(s => s.date),
        ...Object.keys(completions)
            .map(key => key.split(":")[1])
    ].filter(validBackupDate).sort();

    const today = perthDate();

    const names = {
        woolworths: "Woolworths",
        centrelink: "Centrelink",
        apm: "APM"
    };

    const outstanding = [];

    if (dates.length > 0) {
        const earliest = dates[0];

        for (const type of Object.keys(names)) {
            let offset = 0;

            while (true) {
                const period =
                    dashboardReportPeriod(type, offset);

                if (period.end < earliest) break;

                const due =
                    dashboardDueDate(type, period);

                const status =
                    dashboardReportStatus(type, period);

                const hasShifts = shifts.some(shift =>
                    shift.date >= period.start &&
                    shift.date <= period.end
                );

                const hasRecord = Boolean(
                    completions[type + ":" + period.start]
                );

                const isOutstanding =
                    status === "review" ||
                    (
                        status === "pending" &&
                        (offset < 0 || due <= today)
                    );

                if ((hasShifts || hasRecord) &&
                    isOutstanding) {

                    outstanding.push({
                        type,
                        offset,
                        period,
                        status,
                        due
                    });
                }

                offset--;
            }
        }
    }

    outstanding.sort(
        (a, b) => a.due.localeCompare(b.due)
    );

    if (outstanding.length === 0) {
        container.innerHTML = `
            <article class="report-card">
                <h3>Outstanding reports</h3>
                <p class="dashboard-status completed">
                    ✓ No outstanding reports
                </p>
            </article>
        `;

        return;
    }

    container.innerHTML = `
        <article class="report-card">
            <h3>Outstanding reports (${outstanding.length})</h3>

            ${outstanding.map((item, index) => `
                <div class="outstanding-item">

                    <strong>${names[item.type]}</strong>

                    <p>
                        ${formatPeriod(
                            item.period.start,
                            item.period.end
                        )}
                    </p>

                    <p class="dashboard-due">
                        ${item.type === "woolworths"
                            ? "Payday"
                            : "Reporting date"}:
                        ${reportDateLabel(item.due)}
                    </p>

                    <p class="dashboard-status ${item.status}">
                        ${dashboardStatusText(
                            item.type,
                            item.status
                        )}
                    </p>

                    <button class="secondary-button"
                            data-outstanding="${index}">
                        Open report
                    </button>
                </div>
            `).join("")}
        </article>
    `;

    container.querySelectorAll("[data-outstanding]")
        .forEach(button => {
            button.onclick = () => {
                const item = outstanding[
                    Number(button.dataset.outstanding)
                ];

                openDashboardReport(
                    item.type, item.offset
                );
            };
        });
}


// ========================================
// Progressive Web App registration
// ========================================

if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
        navigator.serviceWorker
            .register("./sw.js", {
                updateViaCache: "none"
            })
            .then(registration => {
                console.log(
                    "Timesheet Pie service worker registered:",
                    registration.scope
                );
            })
            .catch(error => {
                console.error(
                    "Service worker registration failed:",
                    error
                );
            });
    });
}

// ========================================
// Calendar
// ========================================

let calendarReturnAfterSave = false;
let calendarSelectedDate = perthDate();
let calendarMonth = calendarSelectedDate.slice(0, 7);

function moveCalendarMonth(amount) {
    const date = new Date(calendarMonth + "-01T12:00:00Z");

    date.setUTCMonth(date.getUTCMonth() + amount);

    calendarMonth = date.toISOString().slice(0, 7);

    renderCalendar();
}

function calendarToday() {
    calendarSelectedDate = perthDate();
    calendarMonth = calendarSelectedDate.slice(0, 7);

    renderCalendar();
}

function selectCalendarDate(date) {
    calendarSelectedDate = date;
    calendarMonth = date.slice(0, 7);

    renderCalendar();
}

function renderCalendar() {
    const container =
        document.getElementById("calendar-content");

    const shifts = new Map(
        loadShifts().map(shift => [shift.date, shift])
    );

    const today = perthDate();
    const first = calendarMonth + "-01";
    const firstDate = new Date(first + "T12:00:00Z");

    const monthTitle = firstDate.toLocaleDateString(
        "en-AU",
        {
            month: "long",
            year: "numeric",
            timeZone: "UTC"
        }
    );

    const offset = (firstDate.getUTCDay() + 6) % 7;
    const gridStart = addDays(first, -offset);

    const daysInMonth = new Date(Date.UTC(
        firstDate.getUTCFullYear(),
        firstDate.getUTCMonth() + 1,
        0
    )).getUTCDate();

    const cellCount =
        Math.ceil((offset + daysInMonth) / 7) * 7;

    let cells = "";

    for (let i = 0; i < cellCount; i++) {
        const date = addDays(gridStart, i);
        const day = Number(date.slice(8, 10));

        const classes = ["calendar-day"];
        const shift = shifts.get(date);

        const status = shift &&
            isValidShiftStatus(shift.status)
            ? shift.status
            : "";

        const markerClass = status
            ? "marker-" + status
            : "";

        const extraHolidayMarker =
            isPublicHoliday(shift) &&
            status !== "public_holiday";

        if (date.slice(0, 7) !== calendarMonth) {
            classes.push("outside-month");
        }

        if (date === today) {
            classes.push("calendar-today");
        }

        if (date === calendarSelectedDate) {
            classes.push("calendar-selected");
        }

        cells += `
            <button class="${classes.join(" ")}"
                    data-calendar-date="${date}"
                    aria-label="${reportFullDate(date)}${status ? ", " + shiftStatusLabel(status) : ""}${extraHolidayMarker ? ", Public holiday" : ""}"
                    aria-pressed="${date === calendarSelectedDate}">
                <span>${day}</span>
                <span class="calendar-markers" aria-hidden="true">
                    <span class="calendar-marker ${markerClass}"></span>
                    ${extraHolidayMarker
                        ? '<span class="calendar-marker marker-public_holiday"></span>'
                        : ""}
                </span>
            </button>
        `;
    }

    container.innerHTML = `
        <article class="report-card">

            <div class="calendar-toolbar">
                <button id="calendar-prev"
                        aria-label="Previous month">‹</button>

                <h3>${monthTitle}</h3>

                <button id="calendar-next"
                        aria-label="Next month">›</button>
            </div>

            <button class="calendar-today-button"
                    id="calendar-go-today">
                Today
            </button>

            <div class="calendar-grid">
                ${["Mon", "Tue", "Wed", "Thu",
                   "Fri", "Sat", "Sun"].map(day => `
                    <div class="calendar-weekday">
                        ${day}
                    </div>
                `).join("")}

                ${cells}
            </div>

            <div class="calendar-legend">
                ${Object.entries(SHIFT_STATUSES)
                    .map(([status, definition]) => `
                        <span>
                            <i class="calendar-marker marker-${status}"></i>
                            ${definition.label}
                        </span>
                    `).join("")}

                <span>
                    <i class="calendar-marker marker-rostered"></i>
                    <i class="calendar-marker marker-public_holiday"></i>
                    Additional purple marker = public holiday
                </span>
            </div>

        </article>

        ${renderCalendarDetails(shifts)}
        ${renderCalendarWeek(shifts)}
    `;

    bindCalendarShiftActions();

    document.getElementById("calendar-prev")
        .addEventListener("click", () =>
            moveCalendarMonth(-1));

    document.getElementById("calendar-next")
        .addEventListener("click", () =>
            moveCalendarMonth(1));

    document.getElementById("calendar-go-today")
        .addEventListener("click", calendarToday);

    container.querySelectorAll("[data-calendar-date]")
        .forEach(button => {
            button.addEventListener("click", () =>
                selectCalendarDate(
                    button.dataset.calendarDate
                )
            );
        });
}

// Calendar shift details

function calendarStatusLabel(status) {
    return shiftStatusLabel(status);
}

function renderCalendarDetails(shifts) {
    const date = calendarSelectedDate;
    const shift = shifts.get(date);

    return `
        <article class="report-card">
            <h3>${reportFullDate(date)}</h3>

            ${shift ? `
                <div class="calendar-detail-heading">
                    <strong>
                        ${shift.start} – ${shift.end}
                    </strong>

                    <span class="calendar-status status-${shift.status}">
                        ${calendarStatusLabel(shift.status)}
                    </span>
                </div>

                ${isPublicHoliday(shift) &&
                  shift.status !== "public_holiday"
                    ? '<p class="calendar-status status-public_holiday">Public holiday</p>'
                    : ""}

                <p>${shift.meal
                    ? shift.meal + " minute unpaid meal break"
                    : "No unpaid meal break"}</p>

                <div class="hours">
                    ${formatHours(shift.paid)}
                </div>

                <p>${isPaidLeave(shift.status)
                    ? "Paid leave hours"
                    : shift.status === "rostered"
                        ? "Projected paid hours"
                        : "Paid hours"}</p>

                ${isPaidLeave(shift.status)
                    ? "<p>0h 00m actually worked</p>"
                    : ""}

                <div class="calendar-detail-actions">
                    ${shift.status === "rostered" && date <= perthDate()
                        ? `<button class="primary-button"
                            id="calendar-confirm-shift">
                            Confirm Worked
                           </button>`
                        : ""}

                    <button class="secondary-button"
                        id="calendar-edit-shift">
                        Edit shift
                    </button>

                    <button class="delete-button"
                        id="calendar-delete-shift">
                        Delete shift
                    </button>
                </div>
            ` : `
                <p>No shift recorded</p>

                <div class="calendar-detail-actions">
                    <button class="primary-button"
                        id="calendar-add-shift">
                        + Add shift
                    </button>
                </div>
            `}
        </article>
    `;
}

function renderCalendarWeek(shifts) {
    const start = weekStart(calendarSelectedDate, 1);
    const end = addDays(start, 6);

    let rows = "";
    let worked = 0;
    let rostered = 0;
    let paidLeave = 0;

    for (let i = 0; i < 7; i++) {
        const date = addDays(start, i);
        const shift = shifts.get(date);
        const day = new Date(date + "T12:00:00Z");

        const weekday = day.toLocaleDateString(
            "en-AU",
            { weekday: "short", timeZone: "UTC" }
        );

        if (shift?.status === "worked") {
            worked += Number(shift.paid);
        }

        if (shift?.status === "rostered") {
            rostered += Number(shift.paid);
        }

        if (shift && isPaidLeave(shift.status)) {
            paidLeave += Number(shift.paid);
        }

        rows += `
            <button class="calendar-week-row
                ${date === calendarSelectedDate
                    ? "week-row-selected" : ""}"
                data-calendar-date="${date}">

                <span class="calendar-week-date">
                    <small>${weekday}</small>
                    <strong>${day.getUTCDate()}</strong>
                </span>

                <span class="calendar-week-shift">
                    ${shift ? `
                        <strong>
                            ${shift.status === "absent"
                                ? "Absent"
                                : shift.start + " – " + shift.end}
                        </strong>

                        <small class="calendar-status status-${shift.status}">
                            ${calendarStatusLabel(shift.status)}
                        </small>

                        ${isPublicHoliday(shift) &&
                          shift.status !== "public_holiday"
                            ? '<small class="calendar-status status-public_holiday">Public holiday</small>'
                            : ""}
                    ` : `
                        <small>No shift recorded</small>
                    `}
                </span>

                <span class="calendar-week-hours">
                    ${shift ? formatHours(shift.paid) : "—"}
                </span>

                <span class="calendar-chevron">›</span>
            </button>
        `;
    }

    return `
        <article class="report-card">
            <h3>Weekly schedule</h3>
            <p>${formatPeriod(start, end)}</p>

            <div class="calendar-week-list">
                ${rows}
            </div>

            <div class="calendar-week-summary">
                <div>
                    <small>Worked</small>
                    <strong class="calendar-status status-worked">
                        ${formatHours(worked)}
                    </strong>
                </div>

                <div>
                    <small>Rostered</small>
                    <strong class="calendar-status status-rostered">
                        ${formatHours(rostered)}
                    </strong>
                </div>

                <div>
                    <small>Paid leave</small>
                    <strong class="calendar-status status-public_holiday">
                        ${formatHours(paidLeave)}
                    </strong>
                </div>

                <div>
                    <small>Total</small>
                    <strong>${formatHours(worked + rostered + paidLeave)}</strong>
                </div>
            </div>
        </article>
    `;
}

// Calendar shift management

function cancelShiftForm() {
    const returnToCalendar = calendarReturnAfterSave;

    resetShiftForm();

    if (returnToCalendar) {
        showScreen("calendar");
    }
}

function addShiftFromCalendar() {
    resetShiftForm();

    calendarReturnAfterSave = true;

    document.getElementById("shift-date").value =
        calendarSelectedDate;

    const cancel = document.createElement("button");

    cancel.id = "cancel-edit";
    cancel.className = "secondary-button";
    cancel.textContent = "Cancel";
    cancel.onclick = cancelShiftForm;

    document.getElementById("save-shift").after(cancel);

    showScreen("timesheet");
}

function editShiftFromCalendar() {
    resetShiftForm();

    calendarReturnAfterSave = true;

    editShift(calendarSelectedDate);
}

function confirmShiftFromCalendar() {
    if (calendarSelectedDate > perthDate()) {
        alert("You cannot confirm a future shift as worked.");
        return;
    }

    if (!confirm("Confirm this shift as worked?")) {
        return;
    }

    try {
        confirmShift(calendarSelectedDate);
        renderCalendar();
    } catch (error) {
        alert("Unable to confirm shift: " + error.message);
    }
}

function deleteShiftFromCalendar() {
    try {
        deleteShift(calendarSelectedDate);
        renderCalendar();
    } catch (error) {
        alert("Unable to delete shift: " + error.message);
    }
}

function bindCalendarShiftActions() {
    document.getElementById("calendar-delete-shift")
        ?.addEventListener("click", deleteShiftFromCalendar);

    document.getElementById("calendar-add-shift")
        ?.addEventListener("click", addShiftFromCalendar);

    document.getElementById("calendar-edit-shift")
        ?.addEventListener("click", editShiftFromCalendar);

    document.getElementById("calendar-confirm-shift")
        ?.addEventListener("click", confirmShiftFromCalendar);
}
