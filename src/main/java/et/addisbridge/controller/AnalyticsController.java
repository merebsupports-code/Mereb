package et.addisbridge.controller;

import et.addisbridge.security.AuthSupport;
import et.addisbridge.security.AuthUser;
import et.addisbridge.util.CsvUtil;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.*;

@RestController
@RequestMapping("/api/analytics")
@Tag(name = "Analytics & Reports", description = "Role-specific dashboard KPIs, charts, and CSV/JSON report generation")
public class AnalyticsController {
    private final JdbcTemplate jdbc;

    public AnalyticsController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping("/dashboard")
    @Operation(summary = "Get role-tailored dashboard KPIs, charts, and recent activity")
    public Map<String, Object> dashboard() {
        AuthUser user = AuthSupport.requireUser();
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("role", user.role());
        res.put("kpis", buildKpis(user));
        res.put("charts", buildCharts(user));
        res.put("recentActivity", jdbc.queryForList(
                "SELECT id, action, entity_type, entity_id, actor_email, created_at FROM audit_logs WHERE actor_user_id = ? OR ? = 'ADMIN' ORDER BY id DESC LIMIT 8",
                user.id(), user.role()));
        return res;
    }

    @GetMapping("/reports/export")
    @Operation(summary = "Generate downloadable CSV report (jobs, tenders, applications, bids, payroll, contracts, audit)")
    public ResponseEntity<String> exportCsv(@RequestParam String type) {
        AuthUser user = AuthSupport.requireUser();
        String csv;
        String filename = "addisbridge-" + type.toLowerCase() + ".csv";

        switch (type.toLowerCase()) {
            case "jobs" -> {
                List<Map<String, Object>> rows = user.hasRole("ADMIN")
                        ? jdbc.queryForList("SELECT reference_code, title, organization_display, organization_type, region, employment_type, salary_min_etb, salary_max_etb, deadline, status FROM jobs ORDER BY created_at DESC")
                        : jdbc.queryForList("SELECT reference_code, title, organization_display, organization_type, region, employment_type, salary_min_etb, salary_max_etb, deadline, status FROM jobs WHERE employer_id = ? OR status='PUBLISHED' ORDER BY created_at DESC", user.id());
                csv = CsvUtil.toCsv(
                        List.of("Ref Code", "Title", "Organization", "Org Type", "Region", "Type", "Min Salary (ETB)", "Max Salary (ETB)", "Deadline", "Status"),
                        rows,
                        List.of("reference_code", "title", "organization_display", "organization_type", "region", "employment_type", "salary_min_etb", "salary_max_etb", "deadline", "status"));
            }
            case "tenders" -> {
                List<Map<String, Object>> rows = user.hasRole("ADMIN")
                        ? jdbc.queryForList("SELECT reference_code, title, entity_display, procurement_type, procurement_method, region, estimated_budget_etb, awarded_amount_etb, submission_deadline, status FROM tenders ORDER BY created_at DESC")
                        : jdbc.queryForList("SELECT reference_code, title, entity_display, procurement_type, procurement_method, region, estimated_budget_etb, awarded_amount_etb, submission_deadline, status FROM tenders WHERE entity_id=? OR status IN ('PUBLISHED','CLOSED','UNDER_EVALUATION','EVALUATED','AWARDED') ORDER BY created_at DESC", user.id());
                csv = CsvUtil.toCsv(
                        List.of("Ref Code", "Title", "Entity", "Type", "Method", "Region", "Budget (ETB)", "Awarded (ETB)", "Deadline", "Status"),
                        rows,
                        List.of("reference_code", "title", "entity_display", "procurement_type", "procurement_method", "region", "estimated_budget_etb", "awarded_amount_etb", "submission_deadline", "status"));
            }
            case "payroll" -> {
                List<Map<String, Object>> rows = user.hasRole("ADMIN")
                        ? jdbc.queryForList("SELECT p.pay_period, e.full_name, p.gross_salary_etb, p.allowance_etb, p.income_tax_etb, p.pension_etb, p.net_pay_etb, p.payment_reference, p.status FROM payroll_records p JOIN users e ON e.id=p.employee_id ORDER BY p.pay_period DESC")
                        : jdbc.queryForList("SELECT p.pay_period, e.full_name, p.gross_salary_etb, p.allowance_etb, p.income_tax_etb, p.pension_etb, p.net_pay_etb, p.payment_reference, p.status FROM payroll_records p JOIN users e ON e.id=p.employee_id WHERE p.employer_id=? OR p.employee_id=? ORDER BY p.pay_period DESC", user.id(), user.id());
                csv = CsvUtil.toCsv(
                        List.of("Period", "Employee", "Gross (ETB)", "Allowance (ETB)", "Income Tax (ETB)", "Pension 7% (ETB)", "Net Pay (ETB)", "Reference", "Status"),
                        rows,
                        List.of("pay_period", "full_name", "gross_salary_etb", "allowance_etb", "income_tax_etb", "pension_etb", "net_pay_etb", "payment_reference", "status"));
            }
            case "audit" -> {
                AuthSupport.requireRoles("ADMIN");
                List<Map<String, Object>> rows = jdbc.queryForList("SELECT id, actor_email, actor_role, action, entity_type, entity_id, ip_address, entry_hash, created_at FROM audit_logs ORDER BY id DESC LIMIT 1000");
                csv = CsvUtil.toCsv(
                        List.of("ID", "Actor Email", "Role", "Action", "Entity Type", "Entity ID", "IP", "Entry Hash", "Timestamp"),
                        rows,
                        List.of("id", "actor_email", "actor_role", "action", "entity_type", "entity_id", "ip_address", "entry_hash", "created_at"));
            }
            default -> {
                List<Map<String, Object>> rows = user.hasRole("ADMIN")
                        ? jdbc.queryForList("SELECT a.candidate_name, a.candidate_email, j.title, j.organization_display, a.match_score, a.status, a.created_at FROM job_applications a JOIN jobs j ON j.id=a.job_id ORDER BY a.created_at DESC")
                        : jdbc.queryForList("SELECT a.candidate_name, a.candidate_email, j.title, j.organization_display, a.match_score, a.status, a.created_at FROM job_applications a JOIN jobs j ON j.id=a.job_id WHERE j.employer_id=? OR a.applicant_id=? OR a.agency_id=? ORDER BY a.created_at DESC", user.id(), user.id(), user.id());
                csv = CsvUtil.toCsv(
                        List.of("Candidate", "Email", "Job Title", "Organization", "Match %", "Status", "Applied At"),
                        rows,
                        List.of("candidate_name", "candidate_email", "title", "organization_display", "match_score", "status", "created_at"));
            }
        }

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(csv);
    }

    private List<Map<String, Object>> buildKpis(AuthUser user) {
        return switch (user.role()) {
            case "ADMIN" -> List.of(
                    kpi("Total Users", jdbc.queryForObject("SELECT COUNT(*) FROM users", Long.class), "number", "Registered stakeholders"),
                    kpi("Pending Verifications", jdbc.queryForObject("SELECT COUNT(*) FROM users WHERE verification_status='PENDING_VERIFICATION'", Long.class), "warning", "Organizations awaiting review"),
                    kpi("Published Jobs", jdbc.queryForObject("SELECT COUNT(*) FROM jobs WHERE status='PUBLISHED'", Long.class), "teal", "Active vacancies nationwide"),
                    kpi("Active Tender Volume", jdbc.queryForObject("SELECT COALESCE(SUM(estimated_budget_etb),0) FROM tenders", BigDecimal.class), "currency", "Total estimated procurement value")
            );
            case "JOB_SEEKER" -> List.of(
                    kpi("Applications Sent", jdbc.queryForObject("SELECT COUNT(*) FROM job_applications WHERE applicant_id=?", Long.class, user.id()), "number", "Tracked in your pipeline"),
                    kpi("Interviews & Offers", jdbc.queryForObject("SELECT COUNT(*) FROM job_applications WHERE applicant_id=? AND status IN ('INTERVIEW','OFFERED','HIRED')", Long.class, user.id()), "teal", "Active progression"),
                    kpi("Active Contracts", jdbc.queryForObject("SELECT COUNT(*) FROM employment_contracts WHERE employee_id=?", Long.class, user.id()), "number", "Digital employment contracts"),
                    kpi("Saved Items", jdbc.queryForObject("SELECT COUNT(*) FROM saved_items WHERE user_id=?", Long.class, user.id()), "number", "Bookmarked jobs & tenders")
            );
            case "EMPLOYER" -> List.of(
                    kpi("Open Vacancies", jdbc.queryForObject("SELECT COUNT(*) FROM jobs WHERE employer_id=? AND status='PUBLISHED'", Long.class, user.id()), "teal", "Currently live"),
                    kpi("Total Applicants", jdbc.queryForObject("SELECT COUNT(*) FROM job_applications a JOIN jobs j ON j.id=a.job_id WHERE j.employer_id=?", Long.class, user.id()), "number", "Across all postings"),
                    kpi("Active Employees", jdbc.queryForObject("SELECT COUNT(*) FROM employment_contracts WHERE employer_id=? AND status IN ('ACTIVE','PENDING_SIGNATURE')", Long.class, user.id()), "number", "On digital contracts"),
                    kpi("Monthly Payroll", jdbc.queryForObject("SELECT COALESCE(SUM(monthly_salary_etb+allowance_etb),0) FROM employment_contracts WHERE employer_id=? AND status='ACTIVE'", BigDecimal.class, user.id()), "currency", "Committed gross ETB/mo")
            );
            case "RECRUITMENT_AGENCY" -> List.of(
                    kpi("Client Organizations", jdbc.queryForObject("SELECT COUNT(*) FROM agency_clients WHERE agency_id=?", Long.class, user.id()), "number", "Active hiring mandates"),
                    kpi("Talent Pool", jdbc.queryForObject("SELECT COUNT(*) FROM talent_pool_candidates WHERE agency_id=?", Long.class, user.id()), "teal", "Vetted candidates"),
                    kpi("Referrals Sent", jdbc.queryForObject("SELECT COUNT(*) FROM job_applications WHERE agency_id=?", Long.class, user.id()), "number", "Submitted to employers"),
                    kpi("Total Commissions", jdbc.queryForObject("SELECT COALESCE(SUM(commission_amount_etb),0) FROM agency_placements WHERE agency_id=?", BigDecimal.class, user.id()), "currency", "Confirmed & paid ETB")
            );
            case "PROCUREMENT_ENTITY" -> List.of(
                    kpi("My Tenders", jdbc.queryForObject("SELECT COUNT(*) FROM tenders WHERE entity_id=?", Long.class, user.id()), "number", "Across all stages"),
                    kpi("Sealed Vault Ready", jdbc.queryForObject("SELECT COUNT(*) FROM tenders WHERE entity_id=? AND is_sealed=TRUE AND status='CLOSED'", Long.class, user.id()), "warning", "Ready for unsealing"),
                    kpi("Total Bids Received", jdbc.queryForObject("SELECT COUNT(*) FROM bids b JOIN tenders t ON t.id=b.tender_id WHERE t.entity_id=? AND b.status<>'WITHDRAWN'", Long.class, user.id()), "teal", "AES-256-GCM encrypted"),
                    kpi("Awarded Value", jdbc.queryForObject("SELECT COALESCE(SUM(awarded_amount_etb),0) FROM bid_awards WHERE entity_id=?", BigDecimal.class, user.id()), "currency", "Accepted contracts ETB")
            );
            case "EVALUATOR" -> List.of(
                    kpi("Assigned Tenders", jdbc.queryForObject("SELECT COUNT(*) FROM tender_evaluators WHERE evaluator_id=?", Long.class, user.id()), "number", "Committee assignments"),
                    kpi("COI Declared", jdbc.queryForObject("SELECT COUNT(*) FROM tender_evaluators WHERE evaluator_id=? AND coi_declared=TRUE", Long.class, user.id()), "teal", "Compliance verified"),
                    kpi("Scores Submitted", jdbc.queryForObject("SELECT COUNT(*) FROM bid_evaluations WHERE evaluator_id=?", Long.class, user.id()), "number", "Completed bid evaluations"),
                    kpi("Awaiting Review", jdbc.queryForObject("SELECT COUNT(*) FROM tender_evaluators te JOIN tenders t ON t.id=te.tender_id WHERE te.evaluator_id=? AND t.status='UNDER_EVALUATION'", Long.class, user.id()), "warning", "Open evaluation rounds")
            );
            default -> List.of( // SUPPLIER
                    kpi("Active Bids", jdbc.queryForObject("SELECT COUNT(*) FROM bids WHERE supplier_id=? AND status<>'WITHDRAWN'", Long.class, user.id()), "number", "Sealed & opened bids"),
                    kpi("Won Awards", jdbc.queryForObject("SELECT COUNT(*) FROM bid_awards WHERE supplier_id=?", Long.class, user.id()), "teal", "Accepted Letters of Award"),
                    kpi("Contract Value", jdbc.queryForObject("SELECT COALESCE(SUM(contract_value_etb),0) FROM procurement_contracts WHERE supplier_id=?", BigDecimal.class, user.id()), "currency", "Active & awarded ETB"),
                    kpi("Open Tenders", jdbc.queryForObject("SELECT COUNT(*) FROM tenders WHERE status='PUBLISHED'", Long.class), "number", "Available to bid")
            );
        };
    }

    private Map<String, Object> buildCharts(AuthUser user) {
        List<Map<String, Object>> jobsByRegion = jdbc.queryForList(
                "SELECT region AS label, COUNT(*) AS val FROM jobs GROUP BY region ORDER BY val DESC LIMIT 6");
        List<Map<String, Object>> tendersByStatus = jdbc.queryForList(
                "SELECT status AS label, COUNT(*) AS val FROM tenders GROUP BY status ORDER BY val DESC");
        List<Map<String, Object>> tenderBudgetByType = jdbc.queryForList(
                "SELECT procurement_type AS label, COALESCE(SUM(estimated_budget_etb),0) AS val FROM tenders GROUP BY procurement_type ORDER BY val DESC");
        List<Map<String, Object>> appsByStatus = jdbc.queryForList(
                "SELECT status AS label, COUNT(*) AS val FROM job_applications GROUP BY status ORDER BY val DESC");
        return Map.of(
                "jobsByRegion", jobsByRegion,
                "tendersByStatus", tendersByStatus,
                "tenderBudgetByType", tenderBudgetByType,
                "appsByStatus", appsByStatus
        );
    }

    private Map<String, Object> kpi(String label, Object value, String tone, String subtitle) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("label", label);
        m.put("value", value == null ? 0 : value);
        m.put("tone", tone);
        m.put("subtitle", subtitle);
        return m;
    }
}
