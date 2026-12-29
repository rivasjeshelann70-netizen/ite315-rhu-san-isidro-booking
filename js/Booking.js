document.addEventListener('DOMContentLoaded', () => {
    const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    const monthSelect = document.getElementById('calendarMonth');
    const yearSelect = document.getElementById('calendarYear');
    const calGrid = document.querySelector('.cal-grid');
    const monthLabel = document.querySelector('.calendar-toolbar .text-muted');
    const dateText = document.querySelector('.date-selector-box span');
    const slotsPill = document.querySelector('.slots-pill');
    const hiddenDate = document.getElementById('preferred_date');
    const timeSlot = document.getElementById('time_slot');
    const form = document.getElementById('bookingForm');
    const nurseBox = document.querySelector('.readonly-info-box');
    const slotBadges = document.querySelectorAll('.slot-left-badge');
    const navButtons = document.querySelectorAll('.calendar-nav-btn');
    let slotRecords = [];

    function pad(value) { return String(value).padStart(2, '0'); }

    async function loadSlots() {
        if (!monthSelect || !yearSelect) return;
        const month = monthNames.indexOf(monthSelect.value) + 1;
        const year = Number(yearSelect.value);
        try {
            const response = await fetch(`../api/slots.php?month=${month}&year=${year}`, { credentials: 'same-origin', cache: 'no-store' });
            const result = await response.json();
            slotRecords = result.ok ? (result.slots || []) : [];
        } catch (_) {
            slotRecords = [];
        }
        renderCalendar();
    }

    function renderCalendar() {
        if (!calGrid || !monthSelect || !yearSelect) return;
        calGrid.querySelectorAll('.cal-cell').forEach(cell => cell.remove());

        const monthIndex = monthNames.indexOf(monthSelect.value);
        const year = Number(yearSelect.value);
        const days = new Date(year, monthIndex + 1, 0).getDate();
        const firstDayMondayIndex = (new Date(year, monthIndex, 1).getDay() + 6) % 7;

        for (let i = 0; i < firstDayMondayIndex; i++) {
            calGrid.appendChild(document.createElement('div')).className = 'cal-cell cal-empty';
        }

        for (let day = 1; day <= days; day++) {
            const dateKey = `${year}-${pad(monthIndex + 1)}-${pad(day)}`;
            const record = slotRecords.find(item => item.slot_date === dateKey);
            const cell = document.createElement('div');

            let morning = record ? parseInt(record.morning_slots, 10) : 5;
            let afternoon = record ? parseInt(record.afternoon_slots, 10) : 5;
            let status = record ? record.schedule_status : 'Open';
            if (!Number.isFinite(morning)) morning = 0;
            if (!Number.isFinite(afternoon)) afternoon = 0;

            let cls = 'cal-avail';
            let label = `${morning + afternoon} left`;
            if (status === 'Closed') {
                morning = 0; afternoon = 0; cls = 'cal-closed'; label = 'Closed';
            } else if (status === 'Full' || (morning + afternoon) === 0) {
                morning = 0; afternoon = 0; cls = 'cal-full'; label = 'Full';
            } else if ((morning + afternoon) <= 2) {
                cls = 'cal-limited';
            }

            cell.className = `cal-cell ${cls}`;
            cell.dataset.date = dateKey;
            cell.dataset.morningSlots = String(morning);
            cell.dataset.afternoonSlots = String(afternoon);
            cell.dataset.assignedNurse = record?.assigned_nurse || '';
            cell.innerHTML = `<span class="day-num">${day}</span><span class="day-sub">${label}</span>`;

            if (morning + afternoon > 0) {
                cell.classList.add('clickable');
                cell.addEventListener('click', () => selectDate(cell));
            }
            calGrid.appendChild(cell);
        }

        if (monthLabel) monthLabel.textContent = `${monthSelect.value.slice(0, 3)} ${year}`;

        const preferred = hiddenDate?.value;
        const preferredCell = preferred ? calGrid.querySelector(`.cal-cell[data-date="${preferred}"]`) : null;
        const fallback = calGrid.querySelector('.cal-avail, .cal-limited');
        if (preferredCell && preferredCell.classList.contains('clickable')) selectDate(preferredCell);
        else if (fallback) selectDate(fallback);
    }

    function selectDate(cell) {
        calGrid.querySelectorAll('.cal-selected').forEach(item => item.classList.remove('cal-selected'));
        cell.classList.add('cal-selected');

        const date = cell.dataset.date;
        const [year, month, day] = date.split('-').map(Number);
        const weekday = new Date(year, month - 1, day).toLocaleDateString('en-US', { weekday: 'short' });
        const label = cell.querySelector('.day-sub')?.textContent || '';

        if (dateText) dateText.textContent = `${weekday}, ${monthNames[month - 1].slice(0, 3)} ${day}, ${year} — ${label}`;
        if (hiddenDate) hiddenDate.value = date;
        if (slotsPill) slotsPill.textContent = `${label === 'Full' ? 0 : parseInt(label, 10) || 0} / 10 open`;

        const morning = parseInt(cell.dataset.morningSlots || '0', 10);
        const afternoon = parseInt(cell.dataset.afternoonSlots || '0', 10);
        if (slotBadges[0]) slotBadges[0].textContent = `${morning} left`;
        if (slotBadges[1]) slotBadges[1].textContent = `${afternoon} left`;

        if (nurseBox && cell.dataset.assignedNurse) nurseBox.textContent = cell.dataset.assignedNurse;

        if (timeSlot) {
            [...timeSlot.options].forEach(option => {
                if (option.value.startsWith('Morning')) option.disabled = morning === 0;
                if (option.value.startsWith('Afternoon')) option.disabled = afternoon === 0;
            });
            if (timeSlot.selectedOptions[0]?.disabled) timeSlot.value = '';
        }
    }

    function moveMonth(delta) {
        if (!monthSelect || !yearSelect) return;
        let monthIndex = monthNames.indexOf(monthSelect.value) + delta;
        let year = Number(yearSelect.value);
        if (monthIndex < 0) { monthIndex = 11; year -= 1; }
        if (monthIndex > 11) { monthIndex = 0; year += 1; }
        if (year < 2020) year = 2020;
        if (year > 2100) year = 2100;
        monthSelect.value = monthNames[monthIndex];
        yearSelect.value = String(year);
        loadSlots();
    }

    navButtons[0]?.addEventListener('click', () => moveMonth(-1));
    navButtons[1]?.addEventListener('click', () => moveMonth(1));
    monthSelect?.addEventListener('change', loadSlots);
    yearSelect?.addEventListener('change', loadSlots);
    window.addEventListener('focus', loadSlots);
    window.setInterval(() => {
        if (!document.hidden) loadSlots();
    }, 30000);

    document.querySelector('.date-selector-box')?.addEventListener('click', () => {
        document.querySelector('.calendar-box')?.classList.toggle('d-none');
    });

    form?.addEventListener('submit', async event => {
        event.preventDefault();
        const feedback = document.getElementById('bookingFeedback');
        const required = ['first_name','last_name','email','phone','appointment_type','time_slot'];
        const missing = required.some(name => !form.elements[name]?.value?.trim());
        if (!hiddenDate?.value) missing;

        if (missing) {
            if (feedback) {
                feedback.className = 'alert alert-warning py-2 px-3 small mb-3';
                feedback.textContent = 'Please complete all required fields and choose an available time slot.';
                feedback.classList.remove('d-none');
            }
            return;
        }

        const submitButton = form.querySelector('[type="submit"]');
        submitButton.disabled = true;
        submitButton.textContent = 'Submitting...';

        try {
            const response = await fetch(form.action, {
                method: 'POST',
                body: new FormData(form),
                credentials: 'same-origin'
            });
            const result = await response.json();
            if (feedback) {
                feedback.className = `alert ${result.ok ? 'alert-success' : 'alert-danger'} py-2 px-3 small mb-3`;
                feedback.textContent = result.message || 'Unable to submit appointment.';
                feedback.classList.remove('d-none');
            }
            if (result.ok) {
                form.reset();
                await loadSlots();
            }
        } catch (_) {
            if (feedback) {
                feedback.className = 'alert alert-danger py-2 px-3 small mb-3';
                feedback.textContent = 'Unable to connect to the booking service.';
                feedback.classList.remove('d-none');
            }
        } finally {
            submitButton.disabled = false;
            submitButton.textContent = 'Book Appointment';
        }
    });

    loadSlots();
});
