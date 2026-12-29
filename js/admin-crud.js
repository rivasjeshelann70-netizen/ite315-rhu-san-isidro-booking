(() => {
    const api = '../api/admin.php';

    async function post(action, fields = {}) {
        const body = new URLSearchParams({ action, ...fields });
        const response = await fetch(api, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body,
            credentials: 'same-origin'
        });
        const result = await response.json();
        if (!response.ok || !result.ok) throw new Error(result.message || 'Database operation failed.');
        return result;
    }

    const ask = (label, value = '') => window.prompt(label, value);

    document.addEventListener('click', async (event) => {
        const target = event.target.closest('button,a');
        if (!target) return;

        // Booking approve, complete, restore, and cancel actions
        if (target.classList.contains('row-primary-btn') || target.classList.contains('row-cancel-btn')) {
            event.preventEvent?.();
            const row = target.closest('tr');
            const id = row?.dataset.dbId;
            if (!id) return;
            let status = 'Cancelled';
            if (target.classList.contains('row-primary-btn')) {
                const label = target.textContent.trim();
                status = label === 'Approve' ? 'Confirmed' : label === 'Complete' ? 'Completed' : 'Pending';
            }
            try { await post('appointment_status', { id, status }); location.reload(); }
            catch (error) { alert(error.message); }
        }

        // Contact inquiry status
        if (target.closest('.inquiry-row') && target.matches('button')) {
            const row = target.closest('.inquiry-row');
            const id = row?.dataset.dbId;
            if (!id) return;
            try { await post('message_status', { id, status: 'Resolved' }); location.reload(); }
            catch (error) { alert(error.message); }
        }

        // Health resources delete
        if (target.classList.contains('resource-publish-toggle')) {
            event.preventDefault();
            const card = target.closest('.guide-subcard');
            const id = card?.dataset.dbId;
            if (!id) return;
            const isPublished = target.dataset.published === '1';
            try {
                await post('resource_publish_toggle', { id, is_published: isPublished ? '0' : '1' });
                location.reload();
            } catch (error) { alert(error.message); }
        }

        // Health resources delete
        if (target.classList.contains('remove-link')) {
            event.preventDefault();
            const card = target.closest('.guide-subcard');
            const id = card?.dataset.dbId;
            if (id && confirm('Delete this health resource?')) {
                try { await post('resource_delete', { id }); location.reload(); } catch (error) { alert(error.message); }
            }
        }

        // Health tip delete
        if (target.classList.contains('tip-trash')) {
            event.preventDefault();
            const item = target.closest('.tip-item');
            const id = item?.dataset.dbId;
            if (id && confirm('Delete this health tip?')) {
                try { await post('tip_delete', { id }); location.reload(); } catch (error) { alert(error.message); }
            }
        }

        // Immunization delete
        if (target.classList.contains('delete-action-link')) {
            event.preventDefault();
            const row = target.closest('tr');
            const id = row?.dataset.dbId;
            if (id && confirm('Delete this immunization row?')) {
                try { await post('immunization_delete', { id }); location.reload(); } catch (error) { alert(error.message); }
            }
        }

        // FAQ delete/edit icon
        if (target.classList.contains('faq-edit-icon')) {
            event.preventDefault();
            const card = target.closest('.faq-item-card');
            const id = card?.dataset.dbId;
            if (!id) return;
            const question = ask('FAQ question', card.querySelector('.faq-question')?.textContent.trim());
            if (question === null) return;
            const answer = ask('FAQ answer', card.querySelector('.faq-answer')?.textContent.trim());
            if (answer === null) return;
            try { await post('faq_update', { id, question, answer }); location.reload(); } catch (error) { alert(error.message); }
        }

        // Registered patient delete link
        if (target.classList.contains('delete-patient-link')) {
            event.preventDefault();
            const row = target.closest('tr');
            const id = row?.dataset.dbId;
            if (id && confirm('Delete this patient record?')) {
                try { await post('patient_delete', { id }); location.reload(); } catch (error) { alert(error.message); }
            }
        }

        // Appointment reschedule and view
        if (target.classList.contains('row-reschedule-btn') || target.classList.contains('row-view-btn')) {
            const row = target.closest('tr');
            if (!row) return;
            const id = row.dataset.dbId;
            const modal = document.getElementById('appointmentModal');
            if (!modal) return;

            const details = row.innerText.replace(/\n{2,}/g, '\n').trim();
            document.getElementById('appointmentModalTitle').textContent = target.classList.contains('row-reschedule-btn') ? 'Reschedule Appointment' : 'Appointment Details';
            document.getElementById('appointmentViewDetails').textContent = details;

            const rescheduleFields = document.getElementById('appointmentRescheduleFields');
            const saveButton = document.getElementById('saveRescheduleBtn');
            rescheduleFields.classList.toggle('d-none', target.classList.contains('row-view-btn'));
            saveButton.classList.toggle('d-none', target.classList.contains('row-view-btn'));

            if (target.classList.contains('row-reschedule-btn')) {
                document.getElementById('rescheduleDate').value = row.dataset.date || '';
                document.getElementById('rescheduleShift').value = row.dataset.slot || 'Morning (8:00 AM - 12:00 PM)';
                saveButton.dataset.id = id;
            }

            bootstrap.Modal.getOrCreateInstance(modal).show();
        }
    });

    // Add and create actions
    document.getElementById('addGuideBtn')?.addEventListener('click', async () => {
        const title = ask('Health resource title'); if (!title) return;
        const description = ask('Short description'); if (!description) return;
        const content = ask('Full guide content'); if (!content) return;
        try { await post('resource_create', { title, description, content, category: 'General', is_published: '1' }); location.reload(); } catch (error) { alert(error.message); }
    });

    document.getElementById('addTipBtn')?.addEventListener('click', async () => {
        const title = ask('Health tip title'); if (!title) return;
        const content = ask('Health tip content'); if (!content) return;
        try { await post('tip_create', { title, content }); location.reload(); } catch (error) { alert(error.message); }
    });

    document.getElementById('addImmunizationBtn')?.addEventListener('click', async () => {
        const vaccine = ask('Vaccine name'); if (!vaccine) return;
        const recommended_week = ask('Recommended week'); if (!recommended_week) return;
        const purpose = ask('Purpose'); if (!purpose) return;
        try { await post('immunization_create', { vaccine, recommended_week, purpose }); location.reload(); } catch (error) { alert(error.message); }
    });

    document.getElementById('addFaqBtn')?.addEventListener('click', async () => {
        const question = ask('FAQ question'); if (!question) return;
        const answer = ask('FAQ answer'); if (!answer) return;
        try { await post('faq_create', { question, answer, sort_order: '99' }); location.reload(); } catch (error) { alert(error.message); }
    });

    document.getElementById('registerPatientBtn')?.addEventListener('click', async () => {
        const first_name = ask('Patient first name'); if (!first_name) return;
        const last_name = ask('Patient last name'); if (!last_name) return;
        const email = ask('Patient email') || '';
        const phone = ask('Patient phone') || '';
        const address = ask('Patient address') || '';
        const gestational_weeks = ask('Gestational weeks') || '0';
        const risk_status = ask('Risk status', 'Low Risk') || 'Low Risk';
        try { await post('patient_save', { id: '0', user_id: '0', patient_code: '', first_name, last_name, email, phone, address, gestational_weeks, risk_status }); location.reload(); } catch (error) { alert(error.message); }
    });

    document.getElementById('clinicDetailsForm')?.addEventListener('submit', async (event) => {
        event.preventEvent?.();
        event.preventDefault();
        const fields = {
            hotline: document.getElementById('clinicHotline')?.value || '',
            emergency: document.getElementById('clinicHotline')?.value || '',
            email: document.getElementById('clinicEmail')?.value || '',
            address: document.getElementById('clinicAddress')?.value || '',
            hours: document.getElementById('clinicHours')?.value || ''
        };
        try { await post('clinic_update', fields); alert('Clinic information saved and synchronized.'); } catch (error) { alert(error.message); }
    });

    document.getElementById('publishSlotsBtn')?.addEventListener('click', async () => {
        const dateBadge = document.getElementById('selectedDateBadge')?.textContent || '';
        const parts = dateBadge.match(/([A-Za-z]+)\s+(\d{1,2}),\s+(\d{4})/);
        if (!parts) { alert('Please select a valid calendar date.'); return; }
        const months = {Jan:'01',Feb:'02',Mar:'03',Apr:'04',May:'05',Jun:'06',Jul:'07',Aug:'08',Sep:'09',Oct:'10',Nov:'11',Dec:'12'};
        const slotDate = parts[3] + '-' + (months[parts[1]] || '01') + '-' + parts[2].padStart(2, '0');
        const morning = parseInt(document.getElementById('morningSlotsVal')?.textContent || '0', 10) || 0;
        const afternoon = parseInt(document.getElementById('afternoonSlotsVal')?.textContent || '0', 10) || 0;
        const activeMode = document.querySelector('.mode-btn.active-mode')?.dataset.mode || 'Open / Schedule';
        const scheduleStatus = activeMode === 'Set Closed' ? 'Closed' : (activeMode === 'Mark Full' ? 'Full' : 'Open');
        const nurse = document.getElementById('assignedNurseSelect')?.value || '';
        try {
            await post('slot_save', { slot_date: slotDate, morning_slots: String(morning), afternoon_slots: String(afternoon), schedule_status: scheduleStatus, assigned_nurse: nurse });
            alert('Slot availability published to the frontend for ' + dateBadge + '.');
            location.reload();
        } catch (error) { alert(error.message); }
    });

    document.getElementById('saveRescheduleBtn')?.addEventListener('click', async (event) => {
        const id = event.currentTarget.dataset.id;
        const row = id ? document.querySelector('tr[data-db-id="' + CSS.escape(id) + '"]') : null;
        if (!row) return;
        const date = document.getElementById('rescheduleDate')?.value || '';
        const shift = document.getElementById('rescheduleShift')?.value || '';
        if (!date || !shift) { alert('Please select a date and shift.'); return; }

        const cells = row.querySelectorAll('td');
        const firstNameParts = (cells[1]?.querySelector('.patient-name')?.textContent || '').trim().split(' ');
        const fields = {
            id,
            first_name: firstNameParts.shift() || '',
            last_name: firstNameParts.join(' ') || '',
            email: row.dataset.email || '',
            phone: cells[1]?.querySelector('.patient-phone')?.textContent || '',
            appointment_type: cells[2]?.textContent.trim() || 'Prenatal Check-up',
            appointment_date: date,
            time_slot: shift,
            notes: '',
            status: row.dataset.status || 'Pending'
        };

        try { await post('appointment_update', fields); location.reload(); } catch (error) { alert(error.message); }
    });

    const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];

    function filterAdminBookings() {
        const search = document.getElementById('bookingSearchInput');
        const status = document.getElementById('statusFilterSelect');
        const dateText = document.getElementById('dateFilterText');
        const dateChip = document.getElementById('dateFilterChip');
        const query = (search?.value || '').trim().toLowerCase();
        const selectedStatus = status?.value || 'all';
        let dateKey = '';
        if (dateChip && dateChip.style.display !== 'none' && dateText?.textContent) {
            const match = dateText.textContent.match(/([A-Za-z]+)\s+(\d{1,2}),\s+(\d{4})/);
            if (match) {
                const months = {Jan:'01',Feb:'02',Mar:'03',Apr:'04',May:'05',Jun:'06',Jul:'07',Aug:'08',Sep:'09',Oct:'10',Nov:'11',Dec:'12'};
                dateKey = match[3] + '-' + (months[match[1]] || '01') + '-' + match[2].padStart(2,'0');
            }
        }
        document.querySelectorAll('#bookingsTableBody tr').forEach(row => {
            const matchesSearch = !query || (row.dataset.search || '').includes(query);
            const matchesStatus = selectedStatus === 'all' || row.dataset.status === selectedStatus;
            const matchesDate = !dateKey || row.dataset.date === dateKey;
            row.style.display = matchesSearch && matchesStatus && matchesDate ? '' : 'none';
        });
    }

    document.getElementById('bookingSearchInput')?.addEventListener('input', filterAdminBookings);
    document.getElementById('statusFilterSelect')?.addEventListener('change', filterAdminBookings);
    document.getElementById('clearDateFilter')?.addEventListener('click', () => {
        const chip = document.getElementById('dateFilterChip');
        if (chip) chip.style.display = 'none';
        filterAdminBookings();
    });

    async function loadAdminCalendar() {
        const monthSelect = document.getElementById('adminCalendarMonth');
        const yearSelect = document.getElementById('adminCalendarYear');
        const grid = document.getElementById('calendarDaysGrid');
        if (!monthSelect || !yearSelect || !grid) return;
        const monthIndex = monthNames.indexOf(monthSelect.value);
        const year = Number(yearSelect.value);
        let records = [];
        try {
            const response = await fetch(`../api/slots.php?month=${monthIndex + 1}&year=${year}`, { credentials:'same-origin' });
            const result = await response.json();
            if (result.ok) records = result.slots || [];
        } catch (_) {}

        grid.innerHTML = '';
        const firstMondayIndex = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
        for (let i = 0; i < firstMondayIndex; i++) grid.appendChild(document.createElement('div'));
        const days = new Date(year, monthIndex + 1, 0).getDate();
        for (let day = 1; day <= days; day++) {
            const date = `${year}-${String(monthIndex + 1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
            const record = records.find(item => item.slot_date === date);
            const weekday = new Date(year, monthIndex, day).getDay();
            let morning = record ? parseInt(record.morning_slots,10) : 5;
            let afternoon = record ? parseInt(record.afternoon_slots,10) : 5;
            let status = record?.schedule_status || 'Open';
            let cls = 'status-available';
            let label = `${morning + afternoon} slots`;
            if (weekday === 0 || status === 'Closed') { cls='status-closed'; label='Closed'; morning=0; afternoon=0; }
            else if (status === 'Full' || morning + afternoon === 0) { cls='status-full'; label='Full'; }
            else if (morning + afternoon <= 2) { cls='status-limited'; label=(morning+afternoon)+' left'; }

            const cell = document.createElement('button');
            cell.type='button';
            cell.className=`cal-day-cell ${cls}`;
            cell.dataset.day=String(day); cell.dataset.date=date; cell.dataset.label=label;
            cell.dataset.morning=String(morning); cell.dataset.afternoon=String(afternoon);
            cell.dataset.status=status; cell.dataset.nurse=record?.assigned_nurse || '';
            cell.innerHTML=`<div class="cal-day-num">${day}</div><div class="cal-day-sub">${label}</div>`;
            grid.appendChild(cell);
        }

        const toolbarLabel = document.querySelector('.calendar-toolbar .sync-time');
        if (toolbarLabel) toolbarLabel.textContent = `${monthSelect.value.slice(0,3)} ${year}`;
    }

    document.addEventListener('click', event => {
        const cell = event.target.closest('.cal-day-cell');
        if (!cell) return;
        document.querySelectorAll('.cal-day-cell').forEach(item => item.classList.remove('is-selected'));
        cell.classList.add('is-selected');
        const date = cell.dataset.date;
        const [year,month,day] = date.split('-').map(Number);
        const monthName = monthNames[month-1].slice(0,3);
        document.getElementById('selectedDateBadge').textContent = `${monthName} ${day}, ${year}`;
        document.getElementById('dateFilterText').textContent = `${monthName} ${day}, ${year}`;
        document.getElementById('dateFilterChip').style.display = 'inline-flex';
        document.getElementById('morningSlotsVal').textContent = cell.dataset.morning || '0';
        document.getElementById('afternoonSlotsVal').textContent = cell.dataset.afternoon || '0';
        const nurseSelect = document.getElementById('assignedNurseSelect');
        if (nurseSelect && cell.dataset.nurse) nurseSelect.value = cell.dataset.nurse;
        filterAdminBookings();

        document.querySelectorAll('.mode-btn').forEach(button => button.classList.remove('active-mode'));
        const status = cell.dataset.status;
        const mode = status === 'Closed' ? 'Set Closed' : (status === 'Full' ? 'Mark Full' : 'Open / Schedule');
        document.querySelector(`.mode-btn[data-mode="${CSS.escape(mode)}"]`)?.classList.add('active-mode');
    });

    function moveAdminMonth(delta) {
        const monthSelect = document.getElementById('adminCalendarMonth');
        const yearSelect = document.getElementById('adminCalendarYear');
        if (!monthSelect || !yearSelect) return;
        let monthIndex = monthNames.indexOf(monthSelect.value) + delta;
        let year = Number(yearSelect.value);
        if (monthIndex < 0) { monthIndex=11; year--; }
        if (monthIndex > 11) { monthIndex=0; year++; }
        monthSelect.value = monthNames[monthIndex];
        yearSelect.value = String(year);
        loadAdminCalendar();
    }

    document.getElementById('prevMonthBtn')?.addEventListener('click', () => moveAdminMonth(-1));
    document.getElementById('nextMonthBtn')?.addEventListener('click', () => moveAdminMonth(1));
    document.getElementById('todayBtn')?.addEventListener('click', () => {
        const today = new Date();
        document.getElementById('adminCalendarMonth').value = monthNames[today.getMonth()];
        document.getElementById('adminCalendarYear').value = String(today.getFullYear());
        loadAdminCalendar();
    });
    document.getElementById('adminCalendarMonth')?.addEventListener('change', loadAdminCalendar);
    document.getElementById('adminCalendarYear')?.addEventListener('change', loadAdminCalendar);

    document.querySelector('.manage-link')?.addEventListener('click', async event => {
        event.preventDefault();
        const name = window.prompt('Enter nurse name and specialization:');
        if (!name?.trim()) return;
        try { await post('nurse_save', { nurse_name:name.trim() }); alert('Nurse saved successfully.'); location.reload(); }
        catch (error) { alert(error.message); }
    });

    function ensureUniformWalkInModal() {
        if (document.getElementById('walkInModal')) return;
        const modal = document.createElement('div');
        modal.className = 'modal fade';
        modal.id = 'walkInModal';
        modal.tabIndex = -1;
        modal.setAttribute('aria-hidden', 'true');
        modal.innerHTML = `
            <div class="modal-dialog modal-dialog-centered">
                <div class="modal-content border-0 shadow">
                    <div class="modal-header text-white admin-modal-header">
                        <h5 class="modal-title fs-6 fw-bold">New Walk-in Prenatal Booking</h5>
                        <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close"></button>
                    </div>
                    <form id="uniformWalkInForm">
                        <div class="modal-body admin-modal-body" style="font-size:13px">
                            <div class="mb-3">
                                <label class="form-label fw-semibold" for="walkInName">Patient Full Name</label>
                                <input type="text" id="walkInName" class="form-control form-control-sm" placeholder="e.g., Maria Lourdes Reyes" required>
                            </div>
                            <div class="mb-3">
                                <label class="form-label fw-semibold" for="walkInType">Appointment Type</label>
                                <select id="walkInType" class="form-select form-select-sm">
                                    <option>Prenatal Check-up</option>
                                    <option>Prenatal Immunization (TT2)</option>
                                    <option>Nutritional Counseling</option>
                                    <option>High-Risk Maternal Support</option>
                                </select>
                            </div>
                            <div class="row g-2">
                                <div class="col-6">
                                    <label class="form-label fw-semibold" for="walkInDate">Date</label>
                                    <input type="date" id="walkInDate" class="form-control form-control-sm" required>
                                </div>
                                <div class="col-6">
                                    <label class="form-label fw-semibold" for="walkInShift">Shift</label>
                                    <select id="walkInShift" class="form-select form-select-sm">
                                        <option>Morning (8:00 AM - 12:00 PM)</option>
                                        <option>Afternoon (1:00 PM - 4:00 PM)</option>
                                    </select>
                                </div>
                            </div>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-sm btn-light border" data-bs-dismiss="modal">Cancel</button>
                            <button type="submit" class="btn btn-sm text-white fw-semibold admin-modal-save">Confirm Booking</button>
                        </div>
                    </form>
                </div>
            </div>`;
        document.body.appendChild(modal);

        const dateInput = modal.querySelector('#walkInDate');
        const today = new Date();
        dateInput.value = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;

        modal.querySelector('#uniformWalkInForm').addEventListener('submit', async event => {
            event.preventDefault();
            const submitButton = event.currentTarget.querySelector('[type="submit"]');
            const fullName = modal.querySelector('#walkInName').value.trim().split(/\s+/);
            const firstName = fullName.shift() || '';
            const lastName = fullName.join(' ') || firstName;
            submitButton.disabled = true;
            submitButton.textContent = 'Saving...';
            try {
                await post('walkin_create', {
                    first_name: firstName,
                    last_name: lastName,
                    phone: '',
                    email: '',
                    appointment_date: dateInput.value,
                    appointment_type: modal.querySelector('#walkInType').value,
                    time_slot: modal.querySelector('#walkInShift').value
                });
                bootstrap.Modal.getInstance(modal)?.hide();
                location.reload();
            } catch (error) {
                alert(error.message);
                submitButton.disabled = false;
                submitButton.textContent = 'Confirm Booking';
            }
        });
    }

    document.getElementById('walkinBtn')?.addEventListener('click', () => {
        ensureUniformWalkInModal();
        const modal = document.getElementById('walkInModal');

        const dateBadge = document.getElementById('selectedDateBadge')?.textContent || '';
        const dateMatch = dateBadge.match(/([A-Za-z]+)\s+(\d{1,2}),\s+(\d{4})/);
        if (dateMatch) {
            const months = {Jan:'01',Feb:'02',Mar:'03',Apr:'04',May:'05',Jun:'06',Jul:'07',Aug:'08',Sep:'09',Oct:'10',Nov:'11',Dec:'12'};
            modal.querySelector('#walkInDate').value = `${dateMatch[3]}-${months[dateMatch[1]] || '01'}-${dateMatch[2].padStart(2,'0')}`;
        }

        bootstrap.Modal.getOrCreateInstance(modal).show();
    });

    filterAdminBookings();
})();
