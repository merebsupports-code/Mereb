package et.addisbridge.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import et.addisbridge.security.BidSealCryptoService;
import et.addisbridge.service.AuditService;
import et.addisbridge.util.AppUtil;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Date;
import java.sql.PreparedStatement;
import java.sql.Timestamp;
import java.sql.Types;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;

@Component
public class DemoDataSeeder implements CommandLineRunner {
    private static final Logger log = LoggerFactory.getLogger(DemoDataSeeder.class);

    private final JdbcTemplate jdbc;
    private final PasswordEncoder encoder;
    private final BidSealCryptoService crypto;
    private final AuditService audit;
    private final AppProperties props;
    private final ObjectMapper objectMapper;

    public DemoDataSeeder(JdbcTemplate jdbc, PasswordEncoder encoder, BidSealCryptoService crypto,
                          AuditService audit, AppProperties props, ObjectMapper objectMapper) {
        this.jdbc = jdbc;
        this.encoder = encoder;
        this.crypto = crypto;
        this.audit = audit;
        this.props = props;
        this.objectMapper = objectMapper;
    }

    @Override
    public void run(String... args) {
        if (!props.isSeedDemoData()) {
            log.info("Demo seeding disabled (app.seed-demo-data=false).");
            return;
        }
        Long existingUsers = jdbc.queryForObject("SELECT COUNT(*) FROM users", Long.class);
        if (existingUsers != null && existingUsers > 0) {
            log.info("Database already populated ({} users); skipping demo seed.", existingUsers);
            return;
        }

        log.info("Seeding AddisBridge Ethiopian ETB demo dataset...");
        String pw = encoder.encode("Password123!");

        // Platform settings
        seedSetting("platform_name", "AddisBridge", "GENERAL", "Official platform display name");
        seedSetting("default_currency", "ETB", "CURRENCY", "Canonical storage currency (Ethiopian Birr)");
        seedSetting("fx_etb_to_usd", "0.0079", "CURRENCY", "Display FX conversion rate (1 ETB → USD)");
        seedSetting("fx_etb_to_eur", "0.0073", "CURRENCY", "Display FX conversion rate (1 ETB → EUR)");
        seedSetting("standstill_days_default", "7", "PROCUREMENT", "Default award standstill period in days");
        seedSetting("max_upload_mb", "10", "SECURITY", "Maximum allowed document upload size in MB");

        // Categories (Job & Tender)
        long jcTech = seedCat("JOB", "Software & IT", "software-it", "Engineering, cloud, cybersecurity, and data");
        long jcEng = seedCat("JOB", "Civil & Engineering", "civil-engineering", "Infrastructure, electrical, and mechanical");
        long jcFin = seedCat("JOB", "Finance & Accounting", "finance-accounting", "Banking, audit, tax, and corporate finance");
        long jcProc = seedCat("JOB", "Procurement & Logistics", "procurement-logistics", "Supply chain, tenders, and fleet operations");
        long jcHealth = seedCat("JOB", "Healthcare & Pharma", "healthcare-pharma", "Medical, clinical, and public health");
        long jcEdu = seedCat("JOB", "Education & Research", "education-research", "Universities, EdTech, and policy research");
        long jcAgri = seedCat("JOB", "Agriculture & Energy", "agriculture-energy", "Agri-business, solar, and sustainability");

        long tcIt = seedCat("TENDER", "IT & Telecom Infrastructure", "it-telecom", "Servers, networks, ERP, and cybersecurity");
        long tcWorks = seedCat("TENDER", "Civil Works & Construction", "civil-works", "Roads, buildings, drainage, and utilities");
        long tcEnergy = seedCat("TENDER", "Energy & Power Systems", "energy-power", "Solar microgrids, transformers, and LED lighting");
        long tcSupply = seedCat("TENDER", "General Goods & Supplies", "general-supplies", "Office, medical, and industrial equipment");
        long tcConsult = seedCat("TENDER", "Consultancy & Advisory", "consultancy", "Design supervision, audits, and studies");

        // Stakeholders across EVERY role
        long adminId = seedUser("admin@addisbridge.et", pw, "Dr. Selamawit Tadesse", "+251-11-550-0100", "ADMIN",
                "AddisBridge Platform Authority", "GOVERNMENT", "0001122334", "GOV-AB-001", "Addis Ababa", "Addis Ababa",
                "Governance & Security", "Platform Administration, Compliance, Audit", "PhD Information Systems", 14, "VERIFIED");

        long seekerAbebe = seedUser("abebe.kebede@gmail.com", pw, "Abebe Kebede", "+251-91-122-3344", "JOB_SEEKER",
                null, null, null, null, "Addis Ababa", "Bole, Addis Ababa",
                "Software Engineering", "Java, Spring Boot, SQL, REST API, Docker, Cloud, HTML/CSS", "BSc Software Engineering — Addis Ababa University", 6, "VERIFIED");

        long seekerHana = seedUser("hana.girma@gmail.com", pw, "Hana Girma", "+251-92-233-4455", "JOB_SEEKER",
                null, null, null, null, "Sidama", "Hawassa",
                "Civil Engineering", "AutoCAD, Road Design, Project Management, FIDIC, ETB Costing", "MSc Structural Engineering — Hawassa University", 5, "VERIFIED");

        long seekerDawit = seedUser("dawit.solomon@gmail.com", pw, "Dawit Solomon", "+251-93-344-5566", "JOB_SEEKER",
                null, null, null, null, "Amhara", "Bahir Dar",
                "Procurement & Finance", "Public Procurement, ERP, Contract Management, Financial Analysis, Excel", "BA Procurement & Supply Chain — Bahir Dar University", 4, "VERIFIED");

        long empPrivate = seedUser("hr@ethiosoft.et", pw, "Lidya Tesfaye", "+251-11-662-4410", "EMPLOYER",
                "EthioSoft Technologies PLC", "PRIVATE", "0045891234", "AA/BOL/2018/9921", "Addis Ababa", "Addis Ababa",
                "Information Technology", null, null, 8, "VERIFIED");

        long empGov = seedUser("hr@moe-digital.gov.et", pw, "Ato Getachew Bekele", "+251-11-155-3120", "EMPLOYER",
                "Federal Digital Education Agency", "GOVERNMENT", "0000192837", "GOV-FDEA-019", "Addis Ababa", "Arada, Addis Ababa",
                "Public Sector & Education", null, null, 12, "VERIFIED");

        long agencyId = seedUser("talent@abyssiniatalent.et", pw, "Mekdes Alemu", "+251-11-557-8820", "RECRUITMENT_AGENCY",
                "Abyssinia Executive Search PLC", "PRIVATE", "0056712398", "AA/KIR/2020/4418", "Addis Ababa", "Addis Ababa",
                "Staffing & Recruitment", null, null, 9, "VERIFIED");

        long procGov = seedUser("procurement@aacra.gov.et", pw, "Ato Biruk Haile", "+251-11-371-1450", "PROCUREMENT_ENTITY",
                "Addis Ababa City Roads & Infrastructure Office", "GOVERNMENT", "0000451200", "GOV-AACRA-004", "Addis Ababa", "Addis Ababa",
                "Public Infrastructure", null, null, 11, "VERIFIED");

        long procSoe = seedUser("tenders@ethiopower.gov.et", pw, "W/ro Tigist Mulugeta", "+251-11-556-0091", "PROCUREMENT_ENTITY",
                "Ethiopian Green Energy Corporation", "SOE", "0000881920", "SOE-EGEC-012", "Addis Ababa", "Addis Ababa",
                "Energy & Utilities", null, null, 10, "VERIFIED");

        long eval1 = seedUser("evaluator1@aacra.gov.et", pw, "Eng. Yonas Mekonnen", "+251-91-400-8811", "EVALUATOR",
                "National Procurement Technical Committee", "GOVERNMENT", null, null, "Addis Ababa", "Addis Ababa",
                "Technical Evaluation", "Civil Works, IT Architecture, Standards", "MSc Engineering", 13, "VERIFIED");

        long eval2 = seedUser("evaluator2@aacra.gov.et", pw, "Ato Bereket Alemu", "+251-91-500-7722", "EVALUATOR",
                "National Procurement Technical Committee", "GOVERNMENT", null, null, "Addis Ababa", "Addis Ababa",
                "Financial Evaluation", "Bid Auditing, Cost-Benefit Analysis", "MBA Finance", 10, "VERIFIED");

        long supBlueNile = seedUser("bids@blue-nile-tech.et", pw, "Daniel Negash", "+251-11-663-9012", "SUPPLIER",
                "Blue Nile IT Solutions PLC", "SUPPLIER", "0067123456", "AA/BOL/2017/3320", "Addis Ababa", "Addis Ababa",
                "Enterprise IT & Networking", null, null, 9, "VERIFIED");

        long supSheba = seedUser("tenders@sheba-build.et", pw, "Eng. Solomon Kassahun", "+251-11-442-5580", "SUPPLIER",
                "Sheba Construction & Engineering PLC", "CONTRACTOR", "0078912345", "AA/YEK/2015/1190", "Addis Ababa", "Addis Ababa",
                "Grade-1 General Contractor", null, null, 14, "VERIFIED");

        long supTana = seedUser("sales@tana-supply.et", pw, "Rahel Worku", "+251-58-220-3391", "SUPPLIER",
                "Tana Integrated Supplies PLC", "SUPPLIER", "0089012345", "AMH/BDR/2019/2281", "Amhara", "Bahir Dar",
                "Electrical & Industrial Supply", null, null, 7, "VERIFIED");

        seedUser("info@riftvalley-agri.et", pw, "Kiros Gebre", "+251-22-111-6644", "SUPPLIER",
                "Rift Valley Agri-Works PLC", "CONTRACTOR", "0099123451", "ORM/ADM/2025/8841", "Oromia", "Adama",
                "Irrigation & Agri-Machinery", null, null, 4, "PENDING_VERIFICATION");

        // Agency Clients & Talent Pool
        long cl1 = seedAgencyClient(agencyId, "Dashen Fintech Ventures", "Financial Technology", "PRIVATE", "Samrawit Fikru", "hr@dashenfintech.et", "+251-11-660-1122", "Addis Ababa", "12.00");
        long cl2 = seedAgencyClient(agencyId, "Awash Agro-Processing SC", "Manufacturing", "PRIVATE", "Tadesse Lemma", "jobs@awashagro.et", "+251-22-111-4400", "Oromia", "10.00");
        long cand1 = seedCandidate(agencyId, "Eyerusalem Mengistu", "eyerusalem.m@gmail.com", "+251-91-788-1122", "Senior Java Microservices Engineer", "Java, Spring Boot, PostgreSQL, Kubernetes", 7, "92000", "Addis Ababa");
        seedCandidate(agencyId, "Nahom Zerihun", "nahom.z@gmail.com", "+251-92-311-9988", "Chartered CPA & Audit Manager", "IFRS, Tax Compliance, SAP, Audit", 8, "85000", "Addis Ababa");
        seedCandidate(agencyId, "Bethelhem Assefa", "bethelhem.a@gmail.com", "+251-91-655-4433", "Supply Chain & Tender Specialist", "Public Procurement, Logistics, ERP", 5, "58000", "Hawassa");

        // 10 Rich Ethiopian Job Vacancies (ETB Monthly Salary)
        LocalDate today = LocalDate.now();
        long j1 = seedJob(empPrivate, null, jcTech, "Senior Java / Spring Boot Backend Engineer", "EthioSoft Technologies PLC", "PRIVATE", "FULL_TIME", "HYBRID", "SENIOR", "Addis Ababa", "Addis Ababa", "75000", "110000", 2,
                "Design and scale mission-critical financial and e-government web platforms using Java 21, Spring Boot, and PostgreSQL.",
                "Java, Spring Boot, SQL, REST API, Docker, HTML/CSS", today.plusDays(21), true);
        long j2 = seedJob(empGov, null, jcEng, "Lead Civil & Infrastructure Project Engineer", "Federal Digital Education Agency", "GOVERNMENT", "FULL_TIME", "ON_SITE", "SENIOR", "Sidama", "Hawassa", "48000", "68000", 1,
                "Supervise regional campus construction, contract administration, and quality inspections across southern regions.",
                "AutoCAD, Road Design, Project Management, FIDIC, ETB Costing", today.plusDays(15), true);
        long j3 = seedJob(empPrivate, null, jcProc, "Senior Procurement & E-Bidding Specialist", "EthioSoft Technologies PLC", "PRIVATE", "FULL_TIME", "ON_SITE", "MID", "Addis Ababa", "Addis Ababa", "42000", "62000", 1,
                "Lead electronic tender preparation, vendor qualification, evaluation committees, and supplier contract compliance.",
                "Public Procurement, ERP, Contract Management, Financial Analysis", today.plusDays(19), true);
        long j4 = seedJob(empGov, null, jcEdu, "Digital Curriculum & EdTech Coordinator", "Federal Digital Education Agency", "GOVERNMENT", "FULL_TIME", "HYBRID", "MID", "Addis Ababa", "Addis Ababa", "32000", "46000", 3,
                "Coordinate national e-learning content standards, LMS rollouts, and teacher training workshops across 12 regions.",
                "EdTech, LMS, Project Coordination, Training", today.plusDays(25), false);
        long j5 = seedJob(agencyId, cl1, jcFin, "Corporate Financial Analyst (Fintech)", "Dashen Fintech Ventures", "PRIVATE", "FULL_TIME", "HYBRID", "MID", "Addis Ababa", "Addis Ababa", "50000", "72000", 1,
                "Build ETB revenue models, regulatory reporting packs, and unit economics dashboards for digital payment products.",
                "Financial Analysis, IFRS, Excel, SQL", today.plusDays(14), true);
        long j6 = seedJob(agencyId, cl2, jcAgri, "Plant Electrical & Solar Operations Engineer", "Awash Agro-Processing SC", "PRIVATE", "FULL_TIME", "ON_SITE", "MID", "Oromia", "Adama", "38000", "55000", 2,
                "Maintain industrial automation lines, backup solar microgrids, and preventive maintenance schedules in Adama.",
                "Electrical Engineering, Solar, PLC, Maintenance", today.plusDays(28), false);
        long j7 = seedJob(empPrivate, null, jcTech, "Cybersecurity & Compliance Analyst", "EthioSoft Technologies PLC", "PRIVATE", "FULL_TIME", "REMOTE", "MID", "Addis Ababa", "Addis Ababa", "60000", "88000", 1,
                "Conduct vulnerability assessments, cryptographic code reviews, and ISO 27001 readiness audits for enterprise systems.",
                "Security, OWASP, Linux, Encryption, Audit", today.plusDays(17), false);
        long j8 = seedJob(empGov, null, jcHealth, "Health Logistics & Supply Officer", "Federal Digital Education Agency", "GOVERNMENT", "CONTRACT", "ON_SITE", "ENTRY", "Amhara", "Bahir Dar", "26000", "35000", 4,
                "Support warehouse inventory reconciliation, dispatch scheduling, and regional distribution reporting.",
                "Logistics, Inventory, Excel, Supply Chain", today.plusDays(30), false);
        long j9 = seedJob(empPrivate, null, jcFin, "Senior Tax & Payroll Accountant", "EthioSoft Technologies PLC", "PRIVATE", "FULL_TIME", "ON_SITE", "MID", "Addis Ababa", "Addis Ababa", "36000", "52000", 1,
                "Manage monthly ETB payroll processing under Proclamation 979/2016, pension filings, and ERCA statutory returns.",
                "Payroll, Tax Compliance, IFRS, Peachtree", today.plusDays(12), false);
        long j10 = seedJob(empGov, null, jcEng, "GIS & Urban Drainage Specialist", "Federal Digital Education Agency", "GOVERNMENT", "FULL_TIME", "ON_SITE", "SENIOR", "Dire Dawa", "Dire Dawa", "44000", "64000", 1,
                "Develop GIS drainage asset maps, hydrological models, and maintenance investment plans for municipal upgrades.",
                "GIS, Hydrology, AutoCAD, Urban Planning", today.plusDays(22), false);

        // Applications across pipeline stages
        long app1 = seedApplication(j1, seekerAbebe, null, null, "Abebe Kebede", "abebe.kebede@gmail.com", "+251-91-122-3344",
                "I bring 6 years building Java/Spring Boot banking and civic portals serving millions of users.", "92000", "OFFERED", 94);
        seedApplication(j2, seekerHana, null, null, "Hana Girma", "hana.girma@gmail.com", "+251-92-233-4455",
                "Experienced leading FIDIC road and campus civil works projects across Hawassa and Addis Ababa.", "58000", "INTERVIEW", 91);
        seedApplication(j3, seekerDawit, null, null, "Dawit Solomon", "dawit.solomon@gmail.com", "+251-93-344-5566",
                "Strong background in public procurement compliance, ERP tender workflows, and cost evaluation.", "52000", "SHORTLISTED", 89);
        long app4 = seedApplication(j7, seekerAbebe, null, null, "Abebe Kebede", "abebe.kebede@gmail.com", "+251-91-122-3344",
                "Hands-on experience implementing AES-GCM encryption, JWT RBAC, and chained audit trails.", "85000", "HIRED", 88);
        seedApplication(j5, null, agencyId, cand1, "Eyerusalem Mengistu", "eyerusalem.m@gmail.com", "+251-91-788-1122",
                "Referred by Abyssinia Executive Search PLC — strong fintech API delivery record.", "90000", "SUBMITTED", 82);

        // Pending Job Offer for Abebe (ready to Accept/Decline in UI!)
        jdbc.update(
                """
                INSERT INTO job_offers (application_id, job_id, employer_id, candidate_id, candidate_name, candidate_email,
                    position_title, department, monthly_salary_etb, allowance_etb, employment_type, start_date, expiry_date, terms, status)
                VALUES (?, ?, ?, ?, 'Abebe Kebede', 'abebe.kebede@gmail.com', 'Senior Java / Spring Boot Backend Engineer',
                    'Platform Engineering', 95000.00, 12000.00, 'FULL_TIME', ?, ?, 'Includes medical coverage, transport allowance (ETB 12,000), and annual performance bonus.', 'SENT')
                """,
                app1, j1, empPrivate, seekerAbebe, Date.valueOf(today.plusDays(14)), Date.valueOf(today.plusDays(10))
        );

        // Active signed Employment Contract for Abebe (demoing HR, Onboarding, Leave, Attendance & ETB Payroll)
        String empCode = "EMP-2026-10421";
        String empHash = crypto.sha256Hex(empCode + "|" + empPrivate + "|" + seekerAbebe + "|82000.00");
        long ecId = insertAndGetId(
                """
                INSERT INTO employment_contracts (contract_code, offer_id, employer_id, employee_id, position_title,
                    department, employment_type, work_location, monthly_salary_etb, allowance_etb, start_date,
                    probation_days, terms_text, employer_signed, employee_signed, employee_signed_at, contract_hash, status)
                VALUES (?, NULL, ?, ?, 'Security & Platform Architect', 'Information Security', 'FULL_TIME', 'Addis Ababa',
                    82000.00, 8000.00, ?, 60,
                    'Governed by Ethiopian Labor Proclamation No. 1156/2019. 7% employee pension & statutory income tax apply.',
                    TRUE, TRUE, CURRENT_TIMESTAMP, ?, 'ACTIVE')
                """, empCode, empPrivate, seekerAbebe, Date.valueOf(today.minusDays(75)), empHash);

        jdbc.update("INSERT INTO onboarding_tasks (contract_id, title, description, assigned_to, is_completed, completed_at) VALUES (?, 'Submit Kebele ID / Passport & TIN', 'Verified by HR.', 'EMPLOYEE', TRUE, CURRENT_TIMESTAMP)", ecId);
        jdbc.update("INSERT INTO onboarding_tasks (contract_id, title, description, assigned_to, is_completed, completed_at) VALUES (?, 'Register CBE Salary Account', 'Direct ETB deposit setup complete.', 'EMPLOYEE', TRUE, CURRENT_TIMESTAMP)", ecId);
        jdbc.update("INSERT INTO onboarding_tasks (contract_id, title, description, assigned_to, is_completed) VALUES (?, 'Complete Annual Security Awareness Briefing', 'Acknowledge data protection & encryption policy.', 'EMPLOYEE', FALSE)", ecId);

        jdbc.update(
                "INSERT INTO leave_requests (contract_id, employee_id, employer_id, leave_type, start_date, end_date, days_count, reason, status) VALUES (?, ?, ?, 'ANNUAL', ?, ?, 3, 'Family visit in Bahir Dar', 'PENDING')",
                ecId, seekerAbebe, empPrivate, Date.valueOf(today.plusDays(12)), Date.valueOf(today.plusDays(14)));

        for (int d = 1; d <= 5; d++) {
            jdbc.update(
                    "INSERT INTO attendance_records (contract_id, employee_id, employer_id, work_date, check_in, check_out, hours_worked, status, notes) VALUES (?, ?, ?, ?, '08:30', '17:00', 8.0, 'PRESENT', 'On time')",
                    ecId, seekerAbebe, empPrivate, Date.valueOf(today.minusDays(d)));
        }

        // Historical ETB Payroll Slip
        BigDecimal gross = new BigDecimal("82000.00");
        BigDecimal allow = new BigDecimal("8000.00");
        BigDecimal tax = AppUtil.calculateEthiopianIncomeTax(gross.add(allow));
        BigDecimal pen = AppUtil.calculateEmployeePension(gross);
        BigDecimal net = gross.add(allow).subtract(tax).subtract(pen);
        jdbc.update(
                """
                INSERT INTO payroll_records (contract_id, employee_id, employer_id, pay_period, gross_salary_etb, allowance_etb,
                    income_tax_etb, pension_etb, other_deductions_etb, net_pay_etb, payment_method, payment_reference, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0.00, ?, 'BANK_TRANSFER', 'PAY-2026-88301', 'PAID')
                """, ecId, seekerAbebe, empPrivate, today.minusMonths(1).toString().substring(0, 7), gross, allow, tax, pen, net);

        // Agency placement example
        jdbc.update(
                "INSERT INTO agency_placements (agency_id, agency_client_id, job_id, talent_candidate_id, candidate_name, annual_salary_etb, commission_rate, commission_amount_etb, status, paid_at) VALUES (?, ?, ?, ?, 'Eyerusalem Mengistu', 1080000.00, 12.00, 129600.00, 'PAID', CURRENT_TIMESTAMP)",
                agencyId, cl1, j5, cand1);

        // ============================================================
        // 6 ELECTRONIC TENDERS COVERING EVERY LIFECYCLE STAGE!
        // ============================================================
        LocalDateTime now = LocalDateTime.now();

        // Tender 1: PUBLISHED (Open for sealed bidding + already holds 2 encrypted sealed bids)
        long t1 = seedTender("TND-2026-10011", procGov, tcIt,
                "National E-Learning Data Center Servers & Networking Equipment",
                "Addis Ababa City Roads & Infrastructure Office", "GOVERNMENT", "OPEN_NATIONAL", "GOODS", "Addis Ababa",
                "18500000.00", "350000.00", "500.00", 70, 30, 70,
                "Supply, installation, and 3-year SLA maintenance of rack servers, redundant SAN storage, core switches, and firewall appliances.",
                now.plusDays(18), true, false, "PUBLISHED", true);
        seedCriteria(t1, new Object[][]{
                {"TECHNICAL", "Hardware Specifications & Compliance", "CPU, memory, redundancy, and warranty conformity.", 40},
                {"TECHNICAL", "Implementation & Migration Plan", "Installation timeline, testing, and training plan.", 35},
                {"TECHNICAL", "Prior Public Sector Experience", "At least 3 similar data center deliveries in Ethiopia.", 25}
        });
        seedSealedBid(t1, supBlueNile, "Blue Nile IT Solutions PLC", "17450000.00",
                "Tier-3 redundant rack server architecture with 3-year 24x7 Addis Ababa NOC support and full cybersecurity hardening.", 60, 90, "CPO-CBE-2026-1192", false, null, null, null, null);
        seedSealedBid(t1, supTana, "Tana Integrated Supplies PLC", "18120000.00",
                "Enterprise server cluster with dual-power failover switches, structured fiber cabling, and certified local engineers.", 75, 90, "BG-AWASH-2026-4410", false, null, null, null, null);
        jdbc.update("INSERT INTO tender_clarifications (tender_id, asked_by_user_id, asked_by_label, question, answer, answered_by, answered_at, is_public) VALUES (?, ?, 'Blue Nile IT Solutions PLC', 'Is rack cooling expansion required within Lot 1 or supplied separately by the facility?', 'Facility precision cooling is already installed. Lot 1 covers compute, storage, networking, and rack PDUs only.', ?, CURRENT_TIMESTAMP, TRUE)",
                t1, supBlueNile, procGov);

        // Tender 2: CLOSED (Deadline passed! Holds 2 encrypted sealed bids — READY TO UNSEAL LIVE!)
        long t2 = seedTender("TND-2026-10022", procGov, tcWorks,
                "Construction of 4.2 km Feeder Road & Drainage in Bole Sub-City",
                "Addis Ababa City Roads & Infrastructure Office", "GOVERNMENT", "OPEN_NATIONAL", "WORKS", "Addis Ababa",
                "64200000.00", "1000000.00", "1000.00", 65, 35, 70,
                "Asphalt concrete feeder road construction, reinforced box culverts, roadside walkways, and solar crosswalk beacons.",
                now.minusDays(1), true, false, "CLOSED", true);
        seedCriteria(t2, new Object[][]{
                {"TECHNICAL", "Heavy Equipment & Fleet Readiness", "Pavers, rollers, excavators, and batching plant availability.", 35},
                {"TECHNICAL", "Grade-1 Construction Methodology", "Traffic management, drainage phasing, and QA/QC tests.", 40},
                {"TECHNICAL", "Key Civil Engineering Personnel", "Resident engineer, surveyor, and safety officer credentials.", 25}
        });
        seedSealedBid(t2, supSheba, "Sheba Construction & Engineering PLC", "61850000.00",
                "Complete asphalt paving & reinforced drainage delivery utilizing two automated paving crews and on-site soils lab.", 180, 120, "CPO-DASHEN-2026-8821", false, null, null, null, null);
        seedSealedBid(t2, supTana, "Tana Integrated Supplies PLC", "63900000.00",
                "Joint venture roadworks execution with phased utility relocation and 18-month defects liability coverage.", 210, 120, "BG-CBE-2026-7731", false, null, null, null, null);

        // Tender 3: UNDER_EVALUATION (Unsealed & SHA-256 verified! Assigned to evaluators for scoring!)
        long t3 = seedTender("TND-2026-10033", procSoe, tcEnergy,
                "Supply of Solar Microgrid Inverters & Battery Banks (Lot 1)",
                "Ethiopian Green Energy Corporation", "SOE", "OPEN_INTERNATIONAL", "GOODS", "Oromia",
                "27800000.00", "500000.00", "750.00", 70, 30, 70,
                "High-efficiency hybrid inverters and LiFePO4 battery storage modules serving 14 rural off-grid community stations.",
                now.minusDays(4), false, true, "UNDER_EVALUATION", true);
        seedCriteria(t3, new Object[][]{
                {"TECHNICAL", "Inverter Efficiency & Battery Cycle Life", "IEC certification, ≥97% efficiency, 6000+ cycles.", 45},
                {"TECHNICAL", "Warranty & Spare Parts Depot", "5-year local warranty and rapid replacement stock.", 30},
                {"TECHNICAL", "Commissioning & Operator Training", "Rural technician certification program.", 25}
        });
        long t3b1 = seedSealedBid(t3, supTana, "Tana Integrated Supplies PLC", "25900000.00",
                "IEC 62109 certified LiFePO4 banks with remote SCADA telemetry and 5-year full swap warranty.", 90, 90, "BG-CBE-2026-5012", true, null, null, null, "OPENED");
        seedSealedBid(t3, supBlueNile, "Blue Nile IT Solutions PLC", "26750000.00",
                "Smart grid-tied hybrid inverters with cloud monitoring dashboard and regional field support hubs.", 80, 90, "CPO-AWASH-2026-3091", true, null, null, null, "OPENED");
        jdbc.update("INSERT INTO bid_opening_records (tender_id, opened_by, opening_notes, total_bids, verified_bids, tampered_bids, opening_hash) VALUES (?, ?, 'All 2 sealed bids passed AES-256-GCM authentication and SHA-256 hash verification.', 2, 2, 0, ?)",
                t3, procSoe, crypto.sha256Hex("opening-t3"));
        jdbc.update("INSERT INTO tender_evaluators (tender_id, evaluator_id, role_title, coi_declared, coi_has_conflict) VALUES (?, ?, 'Technical Chair', TRUE, FALSE)", t3, eval1);
        jdbc.update("INSERT INTO tender_evaluators (tender_id, evaluator_id, role_title, coi_declared, coi_has_conflict) VALUES (?, ?, 'Financial Analyst', FALSE, FALSE)", t3, eval2);
        jdbc.update("INSERT INTO bid_evaluations (tender_id, bid_id, evaluator_id, technical_score, financial_score, comments, recommendation) VALUES (?, ?, ?, 86.00, 0, 'Meets all IEC standards with strong spare parts plan.', 'QUALIFIED')",
                t3, t3b1, eval1);

        // Tender 4: EVALUATED (Scored & Ranked #1/#2 — READY TO ISSUE BID ACCEPTANCE & AWARD!)
        long t4 = seedTender("TND-2026-10044", procGov, tcIt,
                "ERP Integration & Cybersecurity Audit Services",
                "Addis Ababa City Roads & Infrastructure Office", "GOVERNMENT", "RESTRICTED", "SERVICES", "Addis Ababa",
                "9400000.00", "150000.00", "300.00", 75, 25, 70,
                "Comprehensive penetration testing, ERP API integration audit, and ISO 27001 control assessment.",
                now.minusDays(8), false, false, "EVALUATED", false);
        long t4b1 = seedSealedBid(t4, supBlueNile, "Blue Nile IT Solutions PLC", "8650000.00",
                "Full OWASP ASVS L2 audit, ERP connector architecture review, and remediation retesting.", 60, 90, "CPO-CBE-2026-9901", true, "91.50", "100.00", "93.63", "EVALUATED_QUALIFIED");
        long t4b2 = seedSealedBid(t4, supTana, "Tana Integrated Supplies PLC", "9100000.00",
                "Independent security testing with executive risk register and SOC playbook workshop.", 75, 90, "BG-CBE-2026-9902", true, "82.00", "95.05", "85.26", "EVALUATED_QUALIFIED");
        jdbc.update("UPDATE bids SET rank_position=1 WHERE id=?", t4b1);
        jdbc.update("UPDATE bids SET rank_position=2 WHERE id=?", t4b2);
        jdbc.update("INSERT INTO bid_opening_records (tender_id, opened_by, opening_notes, total_bids, verified_bids, tampered_bids, opening_hash) VALUES (?, ?, 'Unsealed and verified cleanly.', 2, 2, 0, ?)",
                t4, procGov, crypto.sha256Hex("opening-t4"));

        // Tender 5: AWARDED (Full End-to-End with Letter of Award, Accepted Contract & Milestones!)
        long t5 = seedTender("TND-2026-10055", procSoe, tcEnergy,
                "Smart Street Lighting LED Fixtures Supply & Installation",
                "Ethiopian Green Energy Corporation", "SOE", "OPEN_NATIONAL", "WORKS", "Addis Ababa",
                "14000000.00", "250000.00", "500.00", 70, 30, 70,
                "Supply and retrofit 1,800 energy-saving dimmable LED smart street lights with central outage monitoring.",
                now.minusDays(22), false, false, "AWARDED", true);
        long t5Win = seedSealedBid(t5, supBlueNile, "Blue Nile IT Solutions PLC", "12850000.00",
                "IP66 smart LED luminaires with LoRaWAN dimming gateway and 5-year lumen maintenance warranty.", 120, 90, "CPO-CBE-2026-6620", true, "90.00", "100.00", "93.00", "AWARDED");
        seedSealedBid(t5, supSheba, "Sheba Construction & Engineering PLC", "13400000.00",
                "Full corridor installation with aluminum poles and solar backup modules.", 135, 90, "BG-DASHEN-2026-6621", true, "84.00", "95.90", "87.57", "NOT_SELECTED");
        jdbc.update("UPDATE bids SET rank_position=1 WHERE id=?", t5Win);

        String awardRef = "AWD-2026-70055";
        String letter = "LETTER OF BID ACCEPTANCE & AWARD\nReference: " + awardRef + "\nTender: TND-2026-10055 — Smart Street Lighting LED Fixtures Supply & Installation\nWinner: Blue Nile IT Solutions PLC\nAccepted Amount: ETB 12,850,000.00\n\nFollowing evaluation committee ranking #1 (93.00% combined score), your bid has been formally accepted.";
        String awardHash = crypto.sha256Hex(awardRef + "|" + t5 + "|" + t5Win + "|12850000.00");
        long awardId = insertAndGetId(
                """
                INSERT INTO bid_awards (award_reference, tender_id, bid_id, entity_id, supplier_id, awarded_amount_etb,
                    justification, acceptance_letter_text, standstill_end_date, supplier_accepted, supplier_accepted_at, award_hash, status, issued_by)
                VALUES (?, ?, ?, ?, ?, 12850000.00, 'Ranked #1 with 93.00% combined weighted score and lowest evaluated cost.', ?, ?, TRUE, CURRENT_TIMESTAMP, ?, 'ACCEPTED', ?)
                """, awardRef, t5, t5Win, procSoe, supBlueNile, letter, Date.valueOf(today.minusDays(5)), awardHash, procSoe);
        jdbc.update("UPDATE tenders SET awarded_bid_id=?, awarded_supplier_id=?, awarded_amount_etb=12850000.00, award_justification='Ranked #1 combined score', awarded_at=CURRENT_TIMESTAMP WHERE id=?",
                t5Win, supBlueNile, t5);
        long pcId = insertAndGetId(
                """
                INSERT INTO procurement_contracts (contract_code, award_id, tender_id, entity_id, supplier_id, title,
                    contract_value_etb, start_date, end_date, performance_bond_etb, status, progress_percent)
                VALUES ('PRC-2026-90055', ?, ?, ?, ?, 'Smart Street Lighting LED Fixtures Supply & Installation',
                    12850000.00, ?, ?, 1285000.00, 'ACTIVE', 33)
                """, awardId, t5, procSoe, supBlueNile, Date.valueOf(today.minusDays(4)), Date.valueOf(today.plusDays(116)));
        jdbc.update("INSERT INTO contract_milestones (contract_id, title, description, amount_etb, due_date, status, verified_at, sort_order) VALUES (?, 'Mobilization & 10% Performance Bond', 'Initial deposit verified.', 3855000.00, ?, 'VERIFIED', CURRENT_TIMESTAMP, 1)", pcId, Date.valueOf(today.plusDays(10)));
        jdbc.update("INSERT INTO contract_milestones (contract_id, title, description, amount_etb, due_date, status, supplier_notes, sort_order) VALUES (?, 'First 900 LED Fixtures Delivered', 'Shipped to Addis warehouse.', 5140000.00, ?, 'IN_PROGRESS', 'Customs clearance completed.', 2)", pcId, Date.valueOf(today.plusDays(55)));
        jdbc.update("INSERT INTO contract_milestones (contract_id, title, description, amount_etb, due_date, status, sort_order) VALUES (?, 'Final Commissioning & Acceptance', 'Grid telemetry testing & handover.', 3855000.00, ?, 'PENDING', 3)", pcId, Date.valueOf(today.plusDays(116)));

        // Tender 6: PUBLISHED (Open Consultancy Tender)
        long t6 = seedTender("TND-2026-10066", procSoe, tcConsult,
                "Design Supervision for Regional Water Treatment Facility",
                "Ethiopian Green Energy Corporation", "SOE", "OPEN_NATIONAL", "CONSULTING", "Amhara",
                "6750000.00", "100000.00", "300.00", 80, 20, 75,
                "Engineering design review, environmental impact validation, and construction supervision consultancy.",
                now.plusDays(25), true, false, "PUBLISHED", false);
        seedCriteria(t6, new Object[][]{
                {"TECHNICAL", "Consultancy Methodology & Work Plan", "Quality of technical approach and supervision schedule.", 40},
                {"TECHNICAL", "Lead Engineer & Hydrologist Team", "Academic and field credentials of key experts.", 40},
                {"TECHNICAL", "Comparable Water Projects", "Reference projects completed within East Africa.", 20}
        });

        // Welcome notifications
        jdbc.update("INSERT INTO notifications (user_id, category, title, message, link_hash) VALUES (?, 'EMPLOYMENT', 'Job Offer Pending Your Response', 'EthioSoft Technologies PLC sent you a formal offer (ETB 95,000/mo).', '#/seeker/employment')", seekerAbebe);
        jdbc.update("INSERT INTO notifications (user_id, category, title, message, link_hash) VALUES (?, 'TENDER', 'Sealed Vault Ready for Opening', 'Tender TND-2026-10022 deadline has passed with 2 encrypted bids ready to unseal.', '#/procurement/tenders/" + t2 + "')", procGov);
        jdbc.update("INSERT INTO notifications (user_id, category, title, message, link_hash) VALUES (?, 'VERIFICATION', '1 Organization Awaiting Approval', 'Rift Valley Agri-Works PLC submitted verification details for review.', '#/admin/verifications')", adminId);

        // Initial chained audit ledger entries
        audit.logRaw(adminId, "admin@addisbridge.et", "ADMIN", "PLATFORM_INITIALIZED", "SYSTEM", "bootstrap", "127.0.0.1", Map.of("currency", "ETB", "seededTenders", 6, "seededJobs", 10));
        audit.logRaw(procGov, "procurement@aacra.gov.et", "PROCUREMENT_ENTITY", "TENDER_PUBLISHED", "TENDER", String.valueOf(t1), "127.0.0.1", Map.of("ref", "TND-2026-10011"));
        audit.logRaw(supBlueNile, "bids@blue-nile-tech.et", "SUPPLIER", "SEALED_BID_SUBMITTED", "TENDER", String.valueOf(t1), "127.0.0.1", Map.of("cipher", "AES-256-GCM"));
        audit.logRaw(procSoe, "tenders@ethiopower.gov.et", "PROCUREMENT_ENTITY", "TENDER_AWARDED", "TENDER", String.valueOf(t5), "127.0.0.1", Map.of("awardRef", awardRef, "amountEtb", "12850000.00"));

        log.info("AddisBridge demo dataset seeded successfully. Demo login password: Password123!");
    }

    private void seedSetting(String key, String value, String cat, String desc) {
        jdbc.update("INSERT INTO platform_settings (setting_key, setting_value, category, description) VALUES (?, ?, ?, ?)", key, value, cat, desc);
    }

    private long seedCat(String kind, String name, String slug, String desc) {
        return insertAndGetId("INSERT INTO categories (kind, name, slug, description, is_active) VALUES (?, ?, ?, ?, TRUE)", kind, name, slug, desc);
    }

    private long seedUser(String email, String pwHash, String name, String phone, String role,
                          String orgName, String orgType, String tin, String lic,
                          String region, String city, String sector, String skills,
                          String education, int expYears, String verStatus) {
        return insertAndGetId(
                """
                INSERT INTO users (email, password_hash, full_name, phone, role, organization_name, organization_type,
                    tin_number, trade_license_no, tax_clearance_status, region, city, sector, skills, education,
                    experience_years, avatar_initials, verification_status, is_active)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE)
                """,
                email, pwHash, name, phone, role, orgName, orgType, tin, lic,
                "VERIFIED".equals(verStatus) ? "CLEARED" : "PENDING",
                region, city, sector, skills, education, expYears,
                AppUtil.initials(orgName != null ? orgName : name), verStatus
        );
    }

    private long seedAgencyClient(long agencyId, String name, String industry, String type, String contact, String email, String phone, String region, String comm) {
        return insertAndGetId(
                "INSERT INTO agency_clients (agency_id, client_name, industry, organization_type, contact_person, contact_email, contact_phone, region, commission_rate, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE')",
                agencyId, name, industry, type, contact, email, phone, region, new BigDecimal(comm));
    }

    private long seedCandidate(long agencyId, String name, String email, String phone, String headline, String skills, int exp, String salary, String region) {
        return insertAndGetId(
                "INSERT INTO talent_pool_candidates (agency_id, full_name, email, phone, headline, skills, experience_years, expected_salary_etb, region, availability_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'AVAILABLE')",
                agencyId, name, email, phone, headline, skills, exp, new BigDecimal(salary), region);
    }

    private long seedJob(long empId, Long agencyClientId, long catId, String title, String orgDisplay, String orgType,
                         String empType, String workMode, String expLvl, String region, String city,
                         String minSal, String maxSal, int vacancies, String desc, String skills, LocalDate deadline, boolean featured) {
        String code = AppUtil.generateCode("JOB");
        return insertAndGetId(
                """
                INSERT INTO jobs (reference_code, employer_id, agency_client_id, category_id, title, organization_display,
                    organization_type, employment_type, work_mode, experience_level, region, city, salary_min_etb,
                    salary_max_etb, currency, vacancies, description, responsibilities, requirements, benefits,
                    skills_required, deadline, status, is_featured)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ETB', ?, ?, ?, ?, ?, ?, ?, 'PUBLISHED', ?)
                """,
                code, empId, agencyClientId, catId, title, orgDisplay, orgType, empType, workMode, expLvl, region, city,
                new BigDecimal(minSal), new BigDecimal(maxSal), vacancies, desc,
                "Lead end-to-end delivery, collaborate with cross-functional teams, and maintain strong documentation and quality standards.",
                "Bachelor's degree in a relevant discipline, proven Ethiopian market experience, and strong analytical communication skills.",
                "Competitive ETB compensation, health insurance, transport allowance, pension contribution, and professional training budget.",
                skills, Date.valueOf(deadline), featured
        );
    }

    private long seedApplication(long jobId, Long applicantId, Long agencyId, Long candId, String name, String email,
                                 String phone, String cover, String expSal, String status, int match) {
        return insertAndGetId(
                """
                INSERT INTO job_applications (job_id, applicant_id, agency_id, talent_candidate_id, candidate_name,
                    candidate_email, candidate_phone, cover_letter, expected_salary_etb, status, match_score)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, jobId, applicantId, agencyId, candId, name, email, phone, cover, new BigDecimal(expSal), status, match);
    }

    private long seedTender(String ref, long entityId, long catId, String title, String entityDisplay, String entityType,
                            String method, String type, String region, String budget, String bidSec, String docFee,
                            int techW, int finW, double minTech, String desc, LocalDateTime deadline,
                            boolean isSealed, boolean blind, String status, boolean featured) {
        String nonce = crypto.generateNonceHex();
        return insertAndGetId(
                """
                INSERT INTO tenders (reference_code, entity_id, category_id, title, entity_display, entity_type,
                    procurement_method, procurement_type, region, estimated_budget_etb, bid_security_etb, document_fee_etb,
                    currency, description, scope_of_work, eligibility_requirements, submission_instructions,
                    technical_weight, financial_weight, min_technical_score, submission_deadline, opening_date,
                    seal_nonce, is_sealed, blind_evaluation, status, is_featured, unsealed_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ETB', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                ref, entityId, catId, title, entityDisplay, entityType, method, type, region,
                new BigDecimal(budget), new BigDecimal(bidSec), new BigDecimal(docFee), desc,
                "Full delivery, testing, documentation, knowledge transfer, and warranty support per Ethiopian public procurement standards.",
                "Valid renewed Trade License, TIN certificate, VAT registration, and current Tax Clearance Certificate.",
                "Submit cryptographically sealed proposal electronically via AddisBridge before deadline. Financial prices remain AES-256-GCM encrypted until opening.",
                techW, finW, BigDecimal.valueOf(minTech), Timestamp.valueOf(deadline), Timestamp.valueOf(deadline.plusHours(2)),
                nonce, isSealed, blind, status, featured, isSealed ? null : Timestamp.valueOf(LocalDateTime.now().minusHours(6))
        );
    }

    private void seedCriteria(long tenderId, Object[][] rows) {
        int i = 1;
        for (Object[] r : rows) {
            jdbc.update("INSERT INTO tender_criteria (tender_id, criterion_type, title, description, max_score, sort_order) VALUES (?, ?, ?, ?, ?, ?)",
                    tenderId, r[0], r[1], r[2], new BigDecimal(String.valueOf(r[3])), i++);
        }
    }

    private long seedSealedBid(long tenderId, long supplierId, String supplierDisplay, String amountEtb,
                               String techProposal, int deliveryDays, int validityDays, String secRef,
                               boolean unsealed, String techScore, String finScore, String combScore, String statusOverride) {
        String nonce = jdbc.queryForObject("SELECT seal_nonce FROM tenders WHERE id = ?", String.class, tenderId);
        Map<String, Object> canonical = new LinkedHashMap<>();
        canonical.put("tenderId", tenderId);
        canonical.put("supplierId", supplierId);
        canonical.put("financialAmountEtb", new BigDecimal(amountEtb).setScale(2, RoundingMode.HALF_UP).toPlainString());
        canonical.put("technicalProposal", techProposal);
        canonical.put("deliveryTimelineDays", deliveryDays);
        canonical.put("validityDays", validityDays);
        canonical.put("bidSecurityRef", secRef);

        String json;
        try { json = objectMapper.writeValueAsString(canonical); }
        catch (Exception e) { throw new IllegalStateException(e); }

        BidSealCryptoService.SealedPayload sp = crypto.seal(tenderId, nonce, json);
        String receipt = AppUtil.generateCode("BID");
        String st = statusOverride != null ? statusOverride : "SEALED_SUBMITTED";

        return insertAndGetId(
                """
                INSERT INTO bids (receipt_code, tender_id, supplier_id, supplier_display, sealed_ciphertext, sealed_iv,
                    sealed_auth_tag, bid_hash, is_unsealed, integrity_verified, financial_amount_etb, technical_proposal,
                    delivery_timeline_days, validity_days, bid_security_ref, technical_score, financial_score,
                    combined_score, status, revision_number)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
                """,
                receipt, tenderId, supplierId, supplierDisplay, sp.ciphertextB64(), sp.ivB64(), sp.authTagB64(),
                sp.commitmentHashHex(), unsealed, unsealed ? Boolean.TRUE : null,
                unsealed ? new BigDecimal(amountEtb) : null, unsealed ? techProposal : null,
                unsealed ? deliveryDays : null, unsealed ? validityDays : null, unsealed ? secRef : null,
                techScore != null ? new BigDecimal(techScore) : null,
                finScore != null ? new BigDecimal(finScore) : null,
                combScore != null ? new BigDecimal(combScore) : null, st
        );
    }

    private long insertAndGetId(String sql, Object... args) {
        KeyHolder kh = new GeneratedKeyHolder();
        jdbc.update(con -> {
            PreparedStatement ps = con.prepareStatement(sql, new String[]{"id"});
            for (int i = 0; i < args.length; i++) {
                Object arg = args[i];
                if (arg == null) ps.setNull(i + 1, Types.VARCHAR);
                else ps.setObject(i + 1, arg);
            }
            return ps;
        }, kh);
        return kh.getKey().longValue();
    }
}
