package et.addisbridge.controller;

import et.addisbridge.exception.ApiException;
import et.addisbridge.security.AuthSupport;
import et.addisbridge.security.AuthUser;
import et.addisbridge.security.BidSealCryptoService;
import et.addisbridge.security.RateLimitFilter;
import et.addisbridge.service.AuditService;
import et.addisbridge.service.NotificationService;
import et.addisbridge.util.AppUtil;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.sql.Date;
import java.sql.PreparedStatement;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.*;

@RestController
@RequestMapping("/api/employment")
@Tag(name = "Employment & HR", description = "Job offers, digital employment contracts, onboarding, leave, attendance, and ETB payroll")
public class EmploymentController {
    private final JdbcTemplate jdbc;
    private final AuditService audit;
    private final NotificationService notifications;
    private final BidSealCryptoService crypto;

    public EmploymentController(JdbcTemplate jdbc, AuditService audit, NotificationService notifications, BidSealCryptoService crypto) {
        this.jdbc = jdbc;
        this.audit = audit;
        this.notifications = notifications;
        this.crypto = crypto;
    }

    public record LeaveRequestBody(
            @NotNull Long contractId,
            @NotBlank String leaveType,
            @NotBlank String startDate,
            @NotBlank String endDate,
            @NotBlank String reason
    ) {}

    public record AttendanceBody(
            @NotNull Long contractId,
            @NotBlank String workDate,
            String checkIn,
            String checkOut,
            BigDecimal hoursWorked,
            @NotBlank String status,
            String notes
    ) {}

    public record PayrollRunBody(
            @NotNull Long contractId,
            @NotBlank String payPeriod,
            BigDecimal otherDeductionsEtb,
            String paymentMethod
    ) {}

    @GetMapping("/offers")
    @Operation(summary = "List job offers for current job seeker or employer")
    public List<Map<String, Object>> listOffers() {
        AuthUser user = AuthSupport.requireUser();
        if (user.hasRole("ADMIN")) {
            return jdbc.queryForList(
                    "SELECT o.*, u.organization_name AS employer_org, j.title AS job_title FROM job_offers o JOIN users u ON u.id=o.employer_id JOIN jobs j ON j.id=o.job_id ORDER BY o.created_at DESC");
        }
        if (user.hasRole("JOB_SEEKER")) {
            return jdbc.queryForList(
                    "SELECT o.*, u.organization_name AS employer_org, j.title AS job_title FROM job_offers o JOIN users u ON u.id=o.employer_id JOIN jobs j ON j.id=o.job_id WHERE o.candidate_id = ? ORDER BY o.created_at DESC",
                    user.id());
        }
        return jdbc.queryForList(
                "SELECT o.*, u.organization_name AS employer_org, j.title AS job_title FROM job_offers o JOIN users u ON u.id=o.employer_id JOIN jobs j ON j.id=o.job_id WHERE o.employer_id = ? ORDER BY o.created_at DESC",
                user.id());
    }

    @PostMapping("/offers/{id}/respond")
    @Operation(summary = "Accept or decline a job offer (auto-creates digital employment contract & onboarding tasks on accept)")
    public Map<String, Object> respondOffer(@PathVariable long id, @RequestBody Map<String, String> body,
                                            HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("JOB_SEEKER");
        Map<String, Object> offer = jdbc.queryForMap("SELECT * FROM job_offers WHERE id = ?", id);
        if (offer.get("candidate_id") == null || ((Number) offer.get("candidate_id")).longValue() != user.id()) {
            throw ApiException.forbidden("This offer does not belong to your account.");
        }
        if (!"SENT".equals(offer.get("status"))) {
            throw ApiException.badRequest("This offer has already been responded to.");
        }

        String decision = body.getOrDefault("decision", "ACCEPTED").toUpperCase();
        String notes = body.getOrDefault("notes", "");
        if (!Set.of("ACCEPTED", "DECLINED").contains(decision)) {
            throw ApiException.badRequest("Decision must be ACCEPTED or DECLINED.");
        }

        jdbc.update("UPDATE job_offers SET status=?, responded_at=CURRENT_TIMESTAMP, response_notes=? WHERE id=?",
                decision, notes, id);

        Long employerId = ((Number) offer.get("employer_id")).longValue();
        Long contractId = null;

        if ("ACCEPTED".equals(decision)) {
            jdbc.update("UPDATE job_applications SET status='HIRED', updated_at=CURRENT_TIMESTAMP WHERE id=?", offer.get("application_id"));

            String contractCode = AppUtil.generateCode("EMP");
            String terms = offer.get("terms") != null && !String.valueOf(offer.get("terms")).isBlank()
                    ? String.valueOf(offer.get("terms"))
                    : "Governed by Ethiopian Labor Proclamation No. 1156/2019. Standard 48-hour weekly schedule, 60-day probation period, statutory annual leave, 7% employee / 11% employer pension contribution, and progressive income tax withholding.";
            String hash = crypto.sha256Hex(contractCode + "|" + employerId + "|" + user.id() + "|" + offer.get("monthly_salary_etb") + "|" + terms);

            KeyHolder kh = new GeneratedKeyHolder();
            jdbc.update(con -> {
                PreparedStatement ps = con.prepareStatement(
                        """
                        INSERT INTO employment_contracts
                            (contract_code, offer_id, employer_id, employee_id, position_title, department,
                             employment_type, work_location, monthly_salary_etb, allowance_etb, start_date,
                             probation_days, terms_text, employer_signed, employee_signed, contract_hash, status)
                        VALUES (?, ?, ?, ?, ?, ?, ?, 'Addis Ababa', ?, ?, ?, 60, ?, TRUE, FALSE, ?, 'PENDING_SIGNATURE')
                        """,
                        new String[]{"id"}
                );
                ps.setString(1, contractCode);
                ps.setLong(2, id);
                ps.setLong(3, employerId);
                ps.setLong(4, user.id());
                ps.setString(5, String.valueOf(offer.get("position_title")));
                ps.setString(6, String.valueOf(offer.get("department")));
                ps.setString(7, String.valueOf(offer.get("employment_type")));
                ps.setBigDecimal(8, AppUtil.toBigDecimal(offer.get("monthly_salary_etb")));
                ps.setBigDecimal(9, AppUtil.toBigDecimal(offer.get("allowance_etb")));
                ps.setDate(10, (Date) offer.get("start_date"));
                ps.setString(11, terms);
                ps.setString(12, hash);
                return ps;
            }, kh);
            contractId = kh.getKey().longValue();

            // Seed standard onboarding tasks
            jdbc.update("INSERT INTO onboarding_tasks (contract_id, title, description, assigned_to) VALUES (?, 'Submit Kebele ID / Passport & TIN', 'Provide certified copies for HR payroll registration.', 'EMPLOYEE')", contractId);
            jdbc.update("INSERT INTO onboarding_tasks (contract_id, title, description, assigned_to) VALUES (?, 'Bank Account Verification (CBE/Awash/Dashen)', 'Provide ETB salary account details for direct transfer.', 'EMPLOYEE')", contractId);
            jdbc.update("INSERT INTO onboarding_tasks (contract_id, title, description, assigned_to) VALUES (?, 'Workspace & Access Provisioning', 'Issue email account, badge, and equipment.', 'EMPLOYER')", contractId);

            // Auto-create placement record if referred by an agency
            List<Map<String, Object>> appRow = jdbc.queryForList("SELECT agency_id, talent_candidate_id, candidate_name FROM job_applications WHERE id = ?", offer.get("application_id"));
            if (!appRow.isEmpty() && appRow.getFirst().get("agency_id") != null) {
                Map<String, Object> ar = appRow.getFirst();
                long agencyId = ((Number) ar.get("agency_id")).longValue();
                BigDecimal annual = AppUtil.toBigDecimal(offer.get("monthly_salary_etb")).multiply(BigDecimal.valueOf(12));
                BigDecimal commRate = BigDecimal.valueOf(10);
                BigDecimal commAmt = annual.multiply(commRate).divide(BigDecimal.valueOf(100));
                jdbc.update(
                        "INSERT INTO agency_placements (agency_id, job_id, talent_candidate_id, candidate_name, annual_salary_etb, commission_rate, commission_amount_etb, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'CONFIRMED')",
                        agencyId, offer.get("job_id"), ar.get("talent_candidate_id"), ar.get("candidate_name"), annual, commRate, commAmt
                );
            }

            notifications.notifyUser(employerId, "EMPLOYMENT",
                    "Offer Accepted — Contract Ready",
                    user.fullName() + " accepted the offer for " + offer.get("position_title") + ". Contract " + contractCode + " generated.",
                    "#/employer/hr");
        } else {
            notifications.notifyUser(employerId, "EMPLOYMENT",
                    "Job Offer Declined",
                    user.fullName() + " declined the offer for " + offer.get("position_title") + ".",
                    "#/employer/applicants");
        }

        audit.log(user, "JOB_OFFER_" + decision, "JOB_OFFER", id, RateLimitFilter.extractIp(httpReq), Map.of("contractId", contractId == null ? "" : contractId));
        return Map.of("offerId", id, "status", decision, "contractId", contractId == null ? 0 : contractId);
    }

    @GetMapping("/contracts")
    @Operation(summary = "List employment contracts visible to current user")
    public List<Map<String, Object>> contracts() {
        AuthUser user = AuthSupport.requireUser();
        String base = """
                SELECT c.*, e.full_name AS employee_name, e.email AS employee_email,
                       em.organization_name AS employer_org, em.full_name AS employer_name
                FROM employment_contracts c
                JOIN users e ON e.id = c.employee_id
                JOIN users em ON em.id = c.employer_id
                """;
        List<Map<String, Object>> rows;
        if (user.hasRole("ADMIN")) {
            rows = jdbc.queryForList(base + " ORDER BY c.created_at DESC");
        } else if (user.hasRole("JOB_SEEKER")) {
            rows = jdbc.queryForList(base + " WHERE c.employee_id = ? ORDER BY c.created_at DESC", user.id());
        } else {
            rows = jdbc.queryForList(base + " WHERE c.employer_id = ? ORDER BY c.created_at DESC", user.id());
        }

        for (Map<String, Object> row : rows) {
            long cid = ((Number) row.get("id")).longValue();
            row.put("onboardingTasks", jdbc.queryForList("SELECT * FROM onboarding_tasks WHERE contract_id = ? ORDER BY id", cid));
        }
        return rows;
    }

    @PostMapping("/contracts/{id}/sign")
    @Operation(summary = "Electronically sign an employment contract as the employee")
    public Map<String, Object> signContract(@PathVariable long id, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("JOB_SEEKER");
        Map<String, Object> c = jdbc.queryForMap("SELECT * FROM employment_contracts WHERE id = ?", id);
        if (((Number) c.get("employee_id")).longValue() != user.id()) {
            throw ApiException.forbidden("You can only sign your own contract.");
        }
        jdbc.update("UPDATE employment_contracts SET employee_signed=TRUE, employee_signed_at=CURRENT_TIMESTAMP, status='ACTIVE', updated_at=CURRENT_TIMESTAMP WHERE id=?", id);
        notifications.notifyUser(((Number) c.get("employer_id")).longValue(), "EMPLOYMENT",
                "Employment Contract Signed",
                user.fullName() + " electronically signed contract " + c.get("contract_code") + ".",
                "#/employer/hr");
        audit.log(user, "CONTRACT_SIGNED", "EMPLOYMENT_CONTRACT", id, RateLimitFilter.extractIp(httpReq), Map.of("code", c.get("contract_code")));
        return Map.of("id", id, "status", "ACTIVE", "signed", true);
    }

    @PatchMapping("/onboarding/{taskId}/toggle")
    @Operation(summary = "Toggle completion state of an onboarding checklist task")
    public Map<String, Object> toggleTask(@PathVariable long taskId) {
        AuthUser user = AuthSupport.requireUser();
        Map<String, Object> t = jdbc.queryForMap(
                "SELECT t.*, c.employee_id, c.employer_id FROM onboarding_tasks t JOIN employment_contracts c ON c.id=t.contract_id WHERE t.id=?",
                taskId);
        long empId = ((Number) t.get("employee_id")).longValue();
        long orgId = ((Number) t.get("employer_id")).longValue();
        if (!user.hasRole("ADMIN") && user.id() != empId && user.id() != orgId) {
            throw ApiException.forbidden("Not authorized to update this onboarding task.");
        }
        boolean next = !Boolean.TRUE.equals(t.get("is_completed"));
        jdbc.update("UPDATE onboarding_tasks SET is_completed=?, completed_at=? WHERE id=?",
                next, next ? new java.sql.Timestamp(System.currentTimeMillis()) : null, taskId);
        return Map.of("id", taskId, "isCompleted", next);
    }

    @GetMapping("/leave")
    @Operation(summary = "List leave requests")
    public List<Map<String, Object>> listLeave() {
        AuthUser user = AuthSupport.requireUser();
        String base = """
                SELECT l.*, e.full_name AS employee_name, c.position_title, c.contract_code
                FROM leave_requests l
                JOIN users e ON e.id = l.employee_id
                JOIN employment_contracts c ON c.id = l.contract_id
                """;
        if (user.hasRole("ADMIN")) return jdbc.queryForList(base + " ORDER BY l.created_at DESC");
        if (user.hasRole("JOB_SEEKER")) return jdbc.queryForList(base + " WHERE l.employee_id = ? ORDER BY l.created_at DESC", user.id());
        return jdbc.queryForList(base + " WHERE l.employer_id = ? ORDER BY l.created_at DESC", user.id());
    }

    @PostMapping("/leave")
    @Operation(summary = "Submit a leave request")
    public Map<String, Object> requestLeave(@Valid @RequestBody LeaveRequestBody req, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("JOB_SEEKER");
        Map<String, Object> c = jdbc.queryForMap("SELECT employee_id, employer_id FROM employment_contracts WHERE id = ?", req.contractId());
        if (((Number) c.get("employee_id")).longValue() != user.id()) {
            throw ApiException.forbidden("Invalid contract.");
        }
        LocalDate start = LocalDate.parse(req.startDate());
        LocalDate end = LocalDate.parse(req.endDate());
        if (end.isBefore(start)) throw ApiException.badRequest("End date must be on or after start date.");
        int days = (int) ChronoUnit.DAYS.between(start, end) + 1;
        long employerId = ((Number) c.get("employer_id")).longValue();

        jdbc.update(
                "INSERT INTO leave_requests (contract_id, employee_id, employer_id, leave_type, start_date, end_date, days_count, reason, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')",
                req.contractId(), user.id(), employerId, req.leaveType().toUpperCase(),
                Date.valueOf(start), Date.valueOf(end), days, req.reason()
        );
        notifications.notifyUser(employerId, "HR",
                "New Leave Request",
                user.fullName() + " requested " + days + " day(s) of " + req.leaveType() + " leave.",
                "#/employer/hr");
        audit.log(user, "LEAVE_REQUESTED", "LEAVE", req.contractId(), RateLimitFilter.extractIp(httpReq), Map.of("days", days, "type", req.leaveType()));
        return Map.of("message", "Leave request submitted.", "days", days);
    }

    @PatchMapping("/leave/{id}/decide")
    @Operation(summary = "Approve or reject an employee leave request")
    public Map<String, Object> decideLeave(@PathVariable long id, @RequestBody Map<String, String> body, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("EMPLOYER", "RECRUITMENT_AGENCY", "ADMIN");
        Map<String, Object> lr = jdbc.queryForMap("SELECT * FROM leave_requests WHERE id = ?", id);
        if (!user.hasRole("ADMIN") && ((Number) lr.get("employer_id")).longValue() != user.id()) {
            throw ApiException.forbidden("Not authorized to decide this leave request.");
        }
        String status = body.getOrDefault("status", "APPROVED").toUpperCase();
        if (!Set.of("APPROVED", "REJECTED").contains(status)) throw ApiException.badRequest("Status must be APPROVED or REJECTED.");
        jdbc.update("UPDATE leave_requests SET status=?, decision_notes=?, decided_by=?, decided_at=CURRENT_TIMESTAMP WHERE id=?",
                status, body.getOrDefault("notes", ""), user.id(), id);
        notifications.notifyUser(((Number) lr.get("employee_id")).longValue(), "HR",
                "Leave Request " + status,
                "Your " + lr.get("leave_type") + " leave request was " + status.toLowerCase() + ".",
                "#/seeker/employment");
        audit.log(user, "LEAVE_" + status, "LEAVE", id, RateLimitFilter.extractIp(httpReq), null);
        return Map.of("id", id, "status", status);
    }

    @GetMapping("/attendance")
    @Operation(summary = "List attendance records")
    public List<Map<String, Object>> listAttendance() {
        AuthUser user = AuthSupport.requireUser();
        String base = """
                SELECT a.*, e.full_name AS employee_name, c.position_title
                FROM attendance_records a
                JOIN users e ON e.id = a.employee_id
                JOIN employment_contracts c ON c.id = a.contract_id
                """;
        if (user.hasRole("ADMIN")) return jdbc.queryForList(base + " ORDER BY a.work_date DESC LIMIT 100");
        if (user.hasRole("JOB_SEEKER")) return jdbc.queryForList(base + " WHERE a.employee_id = ? ORDER BY a.work_date DESC LIMIT 60", user.id());
        return jdbc.queryForList(base + " WHERE a.employer_id = ? ORDER BY a.work_date DESC LIMIT 100", user.id());
    }

    @PostMapping("/attendance")
    @Operation(summary = "Record employee attendance")
    public Map<String, Object> recordAttendance(@Valid @RequestBody AttendanceBody req, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("EMPLOYER", "RECRUITMENT_AGENCY", "ADMIN");
        Map<String, Object> c = jdbc.queryForMap("SELECT employee_id, employer_id FROM employment_contracts WHERE id = ?", req.contractId());
        long employerId = ((Number) c.get("employer_id")).longValue();
        long employeeId = ((Number) c.get("employee_id")).longValue();
        if (!user.hasRole("ADMIN") && employerId != user.id()) throw ApiException.forbidden("Not your employee.");

        Date wd = Date.valueOf(req.workDate());
        Integer existing = jdbc.queryForObject(
                "SELECT COUNT(*) FROM attendance_records WHERE contract_id=? AND work_date=?", Integer.class, req.contractId(), wd);
        if (existing != null && existing > 0) {
            jdbc.update(
                    "UPDATE attendance_records SET check_in=?, check_out=?, hours_worked=?, status=?, notes=? WHERE contract_id=? AND work_date=?",
                    req.checkIn(), req.checkOut(), req.hoursWorked() != null ? req.hoursWorked() : BigDecimal.valueOf(8),
                    req.status().toUpperCase(), req.notes(), req.contractId(), wd
            );
        } else {
            jdbc.update(
                    "INSERT INTO attendance_records (contract_id, employee_id, employer_id, work_date, check_in, check_out, hours_worked, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    req.contractId(), employeeId, employerId, wd, req.checkIn(), req.checkOut(),
                    req.hoursWorked() != null ? req.hoursWorked() : BigDecimal.valueOf(8), req.status().toUpperCase(), req.notes()
            );
        }
        audit.log(user, "ATTENDANCE_RECORDED", "ATTENDANCE", req.contractId(), RateLimitFilter.extractIp(httpReq), Map.of("date", req.workDate(), "status", req.status()));
        return Map.of("message", "Attendance saved.");
    }

    @GetMapping("/payroll")
    @Operation(summary = "List ETB payroll records with Ethiopian tax and pension breakdown")
    public List<Map<String, Object>> listPayroll() {
        AuthUser user = AuthSupport.requireUser();
        String base = """
                SELECT p.*, e.full_name AS employee_name, c.position_title, c.contract_code, em.organization_name AS employer_org
                FROM payroll_records p
                JOIN users e ON e.id = p.employee_id
                JOIN users em ON em.id = p.employer_id
                JOIN employment_contracts c ON c.id = p.contract_id
                """;
        if (user.hasRole("ADMIN")) return jdbc.queryForList(base + " ORDER BY p.pay_period DESC, p.issued_at DESC");
        if (user.hasRole("JOB_SEEKER")) return jdbc.queryForList(base + " WHERE p.employee_id = ? ORDER BY p.pay_period DESC", user.id());
        return jdbc.queryForList(base + " WHERE p.employer_id = ? ORDER BY p.pay_period DESC", user.id());
    }

    @PostMapping("/payroll")
    @Operation(summary = "Generate an ETB payroll slip with Ethiopian income tax (Proc. 979/2016) & 7% pension")
    public Map<String, Object> runPayroll(@Valid @RequestBody PayrollRunBody req, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("EMPLOYER", "RECRUITMENT_AGENCY", "ADMIN");
        Map<String, Object> c = jdbc.queryForMap("SELECT * FROM employment_contracts WHERE id = ?", req.contractId());
        long employerId = ((Number) c.get("employer_id")).longValue();
        long employeeId = ((Number) c.get("employee_id")).longValue();
        if (!user.hasRole("ADMIN") && employerId != user.id()) throw ApiException.forbidden("Not your employee.");

        YearMonth.parse(req.payPeriod()); // validates YYYY-MM
        BigDecimal gross = AppUtil.toBigDecimal(c.get("monthly_salary_etb"));
        BigDecimal allowance = AppUtil.toBigDecimal(c.get("allowance_etb"));
        BigDecimal taxable = gross.add(allowance);
        BigDecimal tax = AppUtil.calculateEthiopianIncomeTax(taxable);
        BigDecimal pension = AppUtil.calculateEmployeePension(gross);
        BigDecimal other = req.otherDeductionsEtb() != null ? req.otherDeductionsEtb() : BigDecimal.ZERO;
        BigDecimal net = taxable.subtract(tax).subtract(pension).subtract(other);
        String ref = AppUtil.generateCode("PAY");

        Integer dup = jdbc.queryForObject(
                "SELECT COUNT(*) FROM payroll_records WHERE contract_id=? AND pay_period=?", Integer.class, req.contractId(), req.payPeriod());
        if (dup != null && dup > 0) throw ApiException.conflict("Payroll slip already issued for " + req.payPeriod());

        jdbc.update(
                """
                INSERT INTO payroll_records (contract_id, employee_id, employer_id, pay_period, gross_salary_etb, allowance_etb,
                    income_tax_etb, pension_etb, other_deductions_etb, net_pay_etb, payment_method, payment_reference, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PAID')
                """,
                req.contractId(), employeeId, employerId, req.payPeriod(), gross, allowance, tax, pension, other, net,
                req.paymentMethod() != null ? req.paymentMethod() : "BANK_TRANSFER", ref
        );
        notifications.notifyUser(employeeId, "PAYROLL",
                "Payslip Issued: " + req.payPeriod(),
                "Your net pay of ETB " + net + " has been issued (Ref: " + ref + ").",
                "#/seeker/employment");
        audit.log(user, "PAYROLL_ISSUED", "PAYROLL", req.contractId(), RateLimitFilter.extractIp(httpReq), Map.of("period", req.payPeriod(), "netEtb", net));
        return jdbc.queryForMap("SELECT * FROM payroll_records WHERE contract_id=? AND pay_period=?", req.contractId(), req.payPeriod());
    }
}
