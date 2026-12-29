package com.addisbridge.config;

import com.addisbridge.entity.*;
import com.addisbridge.repository.*;
import com.addisbridge.security.CryptoService;
import com.addisbridge.service.PlatformService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Map;

@Component
public class DataInitializer implements CommandLineRunner {
    private final RoleRepository roleRepo;
    private final UserRepository userRepo;
    private final UserProfileRepository profileRepo;
    private final EmployerRepository employerRepo;
    private final JobSeekerRepository seekerRepo;
    private final AgencyRepository agencyRepo;
    private final InstitutionRepository instRepo;
    private final SupplierRepository supplierRepo;
    private final ContractorRepository contractorRepo;
    private final JobCategoryRepository catRepo;
    private final JobRepository jobRepo;
    private final JobApplicationRepository appRepo;
    private final EmployeeRepository empRepo;
    private final EmploymentContractRepository contractRepo;
    private final TenderRepository tenderRepo;
    private final EvaluationCriterionRepository critRepo;
    private final EvaluationCommitteeRepository commRepo;
    private final BidRepository bidRepo;
    private final BidAwardRepository awardRepo;
    private final PasswordEncoder encoder;
    private final CryptoService crypto;
    private final PlatformService platform;
    private final ObjectMapper om;
    private final boolean seedDemo;
    private final String adminUsername;
    private final String adminEmail;
    private final String adminPassword;
    private final String sysAdminUsername;
    private final String sysAdminEmail;
    private final String sysAdminPassword;

    public DataInitializer(RoleRepository roleRepo, UserRepository userRepo, UserProfileRepository profileRepo,
                           EmployerRepository employerRepo, JobSeekerRepository seekerRepo, AgencyRepository agencyRepo,
                           InstitutionRepository instRepo, SupplierRepository supplierRepo, ContractorRepository contractorRepo,
                           JobCategoryRepository catRepo, JobRepository jobRepo, JobApplicationRepository appRepo,
                           EmployeeRepository empRepo, EmploymentContractRepository contractRepo, TenderRepository tenderRepo,
                           EvaluationCriterionRepository critRepo, EvaluationCommitteeRepository commRepo,
                           BidRepository bidRepo, BidAwardRepository awardRepo, PasswordEncoder encoder,
                           CryptoService crypto, PlatformService platform, ObjectMapper om,
                           @Value("${app.seed-demo-data:true}") boolean seedDemo,
                           @Value("${app.admin.username:admin}") String adminUsername,
                           @Value("${app.admin.email:superadmin@addisbridge.et}") String adminEmail,
                           @Value("${app.admin.password:Admin@Addis2026!}") String adminPassword,
                           @Value("${app.admin.sysadmin-username:sysadmin}") String sysAdminUsername,
                           @Value("${app.admin.sysadmin-email:admin@addisbridge.et}") String sysAdminEmail,
                           @Value("${app.admin.sysadmin-password:SysAdmin@Addis2026!}") String sysAdminPassword) {
        this.roleRepo = roleRepo; this.userRepo = userRepo; this.profileRepo = profileRepo;
        this.employerRepo = employerRepo; this.seekerRepo = seekerRepo; this.agencyRepo = agencyRepo;
        this.instRepo = instRepo; this.supplierRepo = supplierRepo; this.contractorRepo = contractorRepo;
        this.catRepo = catRepo; this.jobRepo = jobRepo; this.appRepo = appRepo; this.empRepo = empRepo;
        this.contractRepo = contractRepo; this.tenderRepo = tenderRepo; this.critRepo = critRepo;
        this.commRepo = commRepo; this.bidRepo = bidRepo; this.awardRepo = awardRepo;
        this.encoder = encoder; this.crypto = crypto; this.platform = platform; this.om = om; this.seedDemo = seedDemo;
        this.adminUsername = adminUsername; this.adminEmail = adminEmail; this.adminPassword = adminPassword;
        this.sysAdminUsername = sysAdminUsername; this.sysAdminEmail = sysAdminEmail; this.sysAdminPassword = sysAdminPassword;
    }

    @Override
    public void run(String... args) throws Exception {
        // Always ensure the 10 required roles exist
        seedRole("SUPER_ADMIN", "Super Administrator", "Full system & security authority");
        seedRole("SYSTEM_ADMIN", "System Administrator", "User management, verification & reports");
        seedRole("JOB_SEEKER", "Job Seeker", "Browse jobs, apply, upload CV & sign contracts");
        seedRole("EMPLOYER", "Employer", "Publish jobs, hire & manage employees");
        seedRole("RECRUITMENT_AGENCY", "Recruitment Agency", "Manage client mandates & referrals");
        seedRole("GOVERNMENT_INSTITUTION", "Government Institution", "Public hiring & institutional tenders");
        seedRole("PROCUREMENT_OFFICER", "Procurement Officer", "E-tenders, unseal bids & issue awards");
        seedRole("EVALUATION_COMMITTEE", "Bid Evaluation Committee", "Score unsealed bids & recommend winners");
        seedRole("SUPPLIER", "Supplier", "Submit sealed bids for goods & services");
        seedRole("CONTRACTOR", "Contractor", "Submit sealed bids for works & construction");

        if (catRepo.count() == 0) {
            catRepo.save(new JobCategory("Software & IT", "Engineering, Web, Java & Cybersecurity"));
            catRepo.save(new JobCategory("Civil & Engineering", "Roads, Buildings, Electrical & Mechanical"));
            catRepo.save(new JobCategory("Finance & Accounting", "Banking, Audit, Tax & Payroll"));
            catRepo.save(new JobCategory("Procurement & Logistics", "Supply Chain & Electronic Bidding"));
            catRepo.save(new JobCategory("Healthcare & Education", "Public Health, Research & Academia"));
        }

        if (!seedDemo || userRepo.count() > 0) {
            ensureAdminCredentials();
            ensureExtraTenderCriteria();
            return;
        }

        String pw = encoder.encode("Password123!");
        User superAdmin = createUser(adminEmail, adminUsername, encoder.encode(adminPassword), "SUPER_ADMIN", "Dr. Selamawit Tadesse", "+251-11-550-0100", "Addis Ababa", true);
        User sysAdmin = createUser(sysAdminEmail, sysAdminUsername, encoder.encode(sysAdminPassword), "SYSTEM_ADMIN", "Ato Yohannes Desta", "+251-11-550-0102", "Addis Ababa", true);
        User seeker = createUser("abebe@gmail.com", null, pw, "JOB_SEEKER", "Abebe Kebede", "+251-91-122-3344", "Addis Ababa", true);
        User employer = createUser("hr@ethiosoft.et", null, pw, "EMPLOYER", "Lidya Tesfaye", "+251-11-662-4410", "Addis Ababa", true);
        User agency = createUser("talent@abyssinia.et", null, pw, "RECRUITMENT_AGENCY", "Mekdes Alemu", "+251-11-557-8820", "Addis Ababa", true);
        User govInst = createUser("director@moe-digital.gov.et", null, pw, "GOVERNMENT_INSTITUTION", "Ato Getachew Bekele", "+251-11-155-3120", "Addis Ababa", true);
        User proc = createUser("procurement@aacra.gov.et", null, pw, "PROCUREMENT_OFFICER", "Ato Biruk Haile", "+251-11-371-1450", "Addis Ababa", true);
        User evaluator = createUser("evaluator@aacra.gov.et", null, pw, "EVALUATION_COMMITTEE", "Eng. Yonas Mekonnen", "+251-91-400-8811", "Addis Ababa", true);
        User supplier = createUser("bids@blueniletech.et", null, pw, "SUPPLIER", "Daniel Negash", "+251-11-663-9012", "Addis Ababa", true);
        User contractor = createUser("bids@shebabuild.et", null, pw, "CONTRACTOR", "Eng. Solomon Kassahun", "+251-11-442-5580", "Addis Ababa", true);

        // Domain profile records
        JobSeeker js = new JobSeeker(); js.setUser(seeker); js.setHeadline("Senior Java & Web Engineer"); js.setSkills("Java, Spring Boot, HTML, CSS, Bootstrap, MySQL"); js.setEducation("BSc Software Engineering"); js.setExperienceYears(5); js.setExpectedSalaryEtb(new BigDecimal("85000")); seekerRepo.save(js);
        Employer em = new Employer(); em.setUser(employer); em.setCompanyName("EthioSoft Technologies PLC"); em.setIndustry("IT"); em.setTinNumber("0045891234"); em.setLicenseNo("AA/2018/9921"); em.setVerificationStatus("VERIFIED"); employerRepo.save(em);
        Agency ag = new Agency(); ag.setUser(agency); ag.setAgencyName("Abyssinia Executive Search"); ag.setLicenseNo("AA/2020/4418"); ag.setSpecialization("Tech & Engineering"); ag.setVerificationStatus("VERIFIED"); agencyRepo.save(ag);
        Institution inst = new Institution(); inst.setUser(govInst); inst.setInstitutionName("Federal Digital Education Agency"); inst.setMinistrySector("Education"); inst.setOfficialCode("GOV-FDEA-01"); inst.setVerificationStatus("VERIFIED"); instRepo.save(inst);
        Supplier sup = new Supplier(); sup.setUser(supplier); sup.setCompanyName("Blue Nile IT Solutions PLC"); sup.setTinNumber("0067123456"); sup.setLicenseNo("AA/2017/3320"); sup.setCategory("IT & Networking"); sup.setVerificationStatus("VERIFIED"); supplierRepo.save(sup);
        Contractor con = new Contractor(); con.setUser(contractor); con.setCompanyName("Sheba Construction PLC"); con.setGrade("Grade-1"); con.setTinNumber("0078912345"); con.setLicenseNo("AA/2015/1190"); con.setVerificationStatus("PENDING"); contractorRepo.save(con);

        JobCategory catIt = catRepo.findByName("Software & IT").orElse(null);
        JobCategory catEng = catRepo.findByName("Civil & Engineering").orElse(null);
        JobCategory catFin = catRepo.findByName("Finance & Accounting").orElse(null);
        JobCategory catProc = catRepo.findByName("Procurement & Logistics").orElse(null);

        Job j1 = saveJob("JOB-2026-101", employer, catIt, "Senior Java Spring Boot Developer", "EthioSoft Technologies PLC", "FULL_TIME", "HYBRID", "Addis Ababa", 75000, 110000, 2, "Java, Spring Boot, MySQL, REST API, Bootstrap", "Design and scale secure enterprise web applications with Java 21, Spring Boot, and MySQL.", 21);
        saveJob("JOB-2026-102", govInst, catEng, "Lead Civil & Infrastructure Engineer", "Federal Digital Education Agency", "FULL_TIME", "ON_SITE", "Hawassa", 48000, 68000, 1, "AutoCAD, Road Design, Project Management", "Supervise regional campus infrastructure and construction quality inspections.", 18);
        saveJob("JOB-2026-103", agency, catFin, "Financial Analyst & ETB Payroll Specialist", "Awash Fintech Ventures", "FULL_TIME", "HYBRID", "Addis Ababa", 42000, 62000, 1, "Accounting, Tax, Payroll, Excel, SQL", "Prepare monthly ETB payroll reports, budgets, and statutory tax filings.", 15);
        saveJob("JOB-2026-104", employer, catProc, "Electronic Procurement Officer", "EthioSoft Technologies PLC", "FULL_TIME", "ON_SITE", "Addis Ababa", 38000, 56000, 1, "E-Bidding, Contracts, Evaluation", "Manage tender documents, supplier qualification, and bid evaluation reports.", 25);

        JobApplication a1 = new JobApplication(); a1.setJob(j1); a1.setApplicant(seeker); a1.setCoverLetter("5+ years building Spring Boot & MySQL enterprise apps."); a1.setExpectedSalaryEtb(new BigDecimal("88000")); a1.setStatus("SHORTLISTED"); appRepo.save(a1);

        Employee empRec = new Employee(); empRec.setEmployeeCode("EMP-2026-001"); empRec.setUser(seeker); empRec.setEmployer(employer); empRec.setDepartment("Platform Engineering"); empRec.setPositionTitle("Software Engineer"); empRec.setHireDate(LocalDate.now().minusMonths(4)); empRec.setEmploymentStatus("ACTIVE"); empRepo.save(empRec);
        EmploymentContract ec = new EmploymentContract(); ec.setContractCode("CNT-2026-001"); ec.setEmployee(empRec); ec.setMonthlySalaryEtb(new BigDecimal("72000")); ec.setAllowanceEtb(new BigDecimal("8000")); ec.setStartDate(LocalDate.now().minusMonths(4)); ec.setEndDate(LocalDate.now().plusMonths(20)); ec.setTerms("Standard Ethiopian Labor Proclamation No. 1156/2019 terms with medical cover and statutory pension."); ec.setEmployeeSigned(true); ec.setStatus("ACTIVE"); contractRepo.save(ec);

        // 4 Electronic Tenders covering full lifecycle
        Tender t1 = saveTender("TND-2026-101", proc, "National Data Center Servers & Core Switches", "Addis Ababa Roads Office", "IT Infrastructure", "GOODS", "Addis Ababa", 18500000, 350000, 70, 30, "Supply, install, and support enterprise rack servers, firewalls, and redundant switches.", LocalDateTime.now().plusDays(18), true, "PUBLISHED");
        Tender t2 = saveTender("TND-2026-102", proc, "Construction of 4.2 km Feeder Road & Drainage", "Addis Ababa Roads Office", "Civil Works", "WORKS", "Addis Ababa", 64200000, 1000000, 65, 35, "Asphalt paving, reinforced concrete culverts, walkways, and solar street beacons.", LocalDateTime.now().minusDays(1), true, "CLOSED");
        Tender t3 = saveTender("TND-2026-103", proc, "Smart LED Street Lighting Supply & Installation", "Addis Ababa Roads Office", "Energy", "WORKS", "Addis Ababa", 14000000, 250000, 70, 30, "Retrofit 1,500 dimmable LED smart street lights with central monitoring.", LocalDateTime.now().minusDays(14), false, "AWARDED");
        Tender t4 = saveTender("TND-2026-104", govInst, "University E-Learning Cloud Platform Consultancy", "Federal Digital Education Agency", "Consultancy", "CONSULTING", "Oromia", 7500000, 120000, 80, 20, "Architecture design, security audit, and staff training for national LMS.", LocalDateTime.now().plusDays(24), true, "PUBLISHED");

        saveCrit(t1, "TECHNICAL", "Hardware Compliance & Warranty", 40);
        saveCrit(t1, "TECHNICAL", "Implementation & SLA Support", 35);
        saveCrit(t1, "TECHNICAL", "Public Sector Experience", 25);
        saveCrit(t2, "TECHNICAL", "Equipment & Fleet Readiness", 40);
        saveCrit(t2, "TECHNICAL", "Civil Works Methodology", 35);
        saveCrit(t2, "TECHNICAL", "Key Personnel Credentials", 25);
        ensureExtraTenderCriteria();

        EvaluationCommittee member = new EvaluationCommittee(); member.setTender(t2); member.setEvaluator(evaluator); member.setCommitteeRole("Technical Chair"); commRepo.save(member);

        // Encrypted Sealed Bids
        saveSealedBid(t1, supplier, "Blue Nile IT Solutions PLC", "17450000.00", "Tier-3 redundant servers with 3-year SLA support.", 60, false, null, null, null, null, "SEALED");
        saveSealedBid(t2, contractor, "Sheba Construction PLC", "61800000.00", "Automated paving crews with full soils QA lab.", 180, false, null, null, null, null, "SEALED");
        saveSealedBid(t2, supplier, "Blue Nile IT Solutions PLC", "63500000.00", "Joint venture roadworks & solar beacons.", 195, false, null, null, null, null, "SEALED");

        Bid win = saveSealedBid(t3, supplier, "Blue Nile IT Solutions PLC", "12850000.00", "IP66 LED luminaires with 5-year maintenance.", 90, true, "90.00", "100.00", "93.00", 1, "AWARDED");
        String letter = "OFFICIAL LETTER OF BID ACCEPTANCE & AWARD\n\nRef: AWD-TND-2026-103\nTender: TND-2026-103 — Smart LED Street Lighting Supply & Installation\nWinner: Blue Nile IT Solutions PLC\nAccepted Amount: ETB 12,850,000.00\n\nCongratulations! Your bid ranked #1 with a combined weighted score of 93.00%.";
        BidAward awd = new BidAward(); awd.setAwardRef("AWD-TND-2026-103"); awd.setTender(t3); awd.setBid(win); awd.setWinner(supplier); awd.setAwardedAmountEtb(new BigDecimal("12850000")); awd.setJustification("Highest combined weighted score (93.00%) and lowest evaluated price."); awd.setAwardLetter(letter); awd.setAwardHash(crypto.sha256(letter)); awd.setImplementationStatus("IN_PROGRESS"); awardRepo.save(awd);

        platform.notifyUser(seeker.getId(), "Application Shortlisted", "Your application for Senior Java Spring Boot Developer was shortlisted.");
        platform.notifyUser(proc.getId(), "Sealed Vault Ready", "TND-2026-102 is closed with 2 encrypted bids ready to unseal.");
        platform.notifyUser(sysAdmin.getId(), "Contractor Pending Verification", "Sheba Construction PLC is awaiting verification review.");
        platform.audit(superAdmin.getEmail(), "SUPER_ADMIN", "SYSTEM_INITIALIZED", "SYSTEM", "init", "Seeded 10 roles, 4 jobs, 4 tenders, sealed bids & award");
    }

    private void ensureAdminCredentials() {
        upgradeOrCreateAdmin(adminEmail, adminUsername, adminPassword, "SUPER_ADMIN", "Dr. Selamawit Tadesse");
        upgradeOrCreateAdmin(sysAdminEmail, sysAdminUsername, sysAdminPassword, "SYSTEM_ADMIN", "Ato Yohannes Desta");
    }

    private void upgradeOrCreateAdmin(String email, String username, String password, String roleName, String fullName) {
        userRepo.findByEmailIgnoreCase(email).ifPresentOrElse(u -> {
            boolean changed = false;
            if ((u.getUsername() == null || u.getUsername().isBlank()) && !userRepo.existsByUsernameIgnoreCase(username)) {
                u.setUsername(username);
                changed = true;
            }
            if (encoder.matches("Password123!", u.getPasswordHash())) {
                u.setPasswordHash(encoder.encode(password));
                changed = true;
            }
            if (changed) userRepo.save(u);
        }, () -> {
            if (!userRepo.existsByUsernameIgnoreCase(username)) {
                createUser(email, username, encoder.encode(password), roleName, fullName, "+251-11-550-0100", "Addis Ababa", true);
            }
        });
    }

    private void ensureExtraTenderCriteria() {
        for (Tender t : tenderRepo.findAll()) {
            if (!critRepo.findByTenderId(t.getId()).isEmpty()) continue;
            if ("TND-2026-103".equals(t.getRefCode())) {
                saveCrit(t, "TECHNICAL", "Luminaire Efficiency & IP66 Rating", 40);
                saveCrit(t, "TECHNICAL", "Smart Control Integration", 35);
                saveCrit(t, "TECHNICAL", "5-Year Warranty & Maintenance Plan", 25);
            } else if ("TND-2026-104".equals(t.getRefCode())) {
                saveCrit(t, "TECHNICAL", "LMS Cloud Architecture Design", 40);
                saveCrit(t, "TECHNICAL", "Cybersecurity & Compliance Plan", 35);
                saveCrit(t, "TECHNICAL", "Training & Knowledge Transfer", 25);
            }
        }
    }

    private void seedRole(String name, String display, String desc) {
        if (roleRepo.findByName(name).isEmpty()) roleRepo.save(new Role(name, display, desc));
    }

    private User createUser(String email, String username, String pwHash, String roleName, String fullName, String phone, String region, boolean verified) {
        User u = new User(); u.setEmail(email); u.setUsername(username); u.setPasswordHash(pwHash);
        u.setRole(roleRepo.findByName(roleName).orElseThrow());
        u.setEmailVerified(verified); u.setAccountStatus("ACTIVE");
        u = userRepo.save(u);
        UserProfile p = new UserProfile(); p.setUser(u); p.setFullName(fullName); p.setPhone(phone); p.setRegion(region);
        String[] parts = fullName.replace("Dr. ", "").replace("Ato ", "").replace("Eng. ", "").split(" ");
        p.setAvatarInitials((parts[0].substring(0, 1) + (parts.length > 1 ? parts[parts.length - 1].substring(0, 1) : "")).toUpperCase());
        profileRepo.save(p);
        return u;
    }

    private Job saveJob(String ref, User owner, JobCategory cat, String title, String org, String type, String mode,
                        String region, int min, int max, int vac, String skills, String desc, int dueDays) {
        Job j = new Job(); j.setRefCode(ref); j.setPostedBy(owner); j.setCategory(cat); j.setTitle(title);
        j.setOrganizationName(org); j.setEmploymentType(type); j.setWorkMode(mode); j.setRegion(region);
        j.setSalaryMinEtb(BigDecimal.valueOf(min)); j.setSalaryMaxEtb(BigDecimal.valueOf(max)); j.setVacancies(vac);
        j.setSkillsRequired(skills); j.setDescription(desc); j.setRequirements("Bachelor degree and proven experience in a related discipline.");
        j.setDeadline(LocalDate.now().plusDays(dueDays)); j.setStatus("OPEN");
        return jobRepo.save(j);
    }

    private Tender saveTender(String ref, User owner, String title, String entity, String cat, String type, String region,
                              int budget, int sec, int tw, int fw, String desc, LocalDateTime dl, boolean sealed, String status) {
        Tender t = new Tender(); t.setRefCode(ref); t.setCreatedBy(owner); t.setTitle(title); t.setEntityName(entity);
        t.setCategory(cat); t.setProcurementType(type); t.setRegion(region);
        t.setEstimatedBudgetEtb(BigDecimal.valueOf(budget)); t.setBidSecurityEtb(BigDecimal.valueOf(sec));
        t.setTechnicalWeight(tw); t.setFinancialWeight(fw); t.setDescription(desc);
        t.setRequirements("Valid Trade License, TIN, VAT registration, and Tax Clearance Certificate.");
        t.setDeadline(dl); t.setSealed(sealed); t.setStatus(status);
        return tenderRepo.save(t);
    }

    private void saveCrit(Tender t, String type, String title, int max) {
        EvaluationCriterion c = new EvaluationCriterion(); c.setTender(t); c.setCriterionType(type); c.setTitle(title); c.setMaxScore(BigDecimal.valueOf(max)); critRepo.save(c);
    }

    private Bid saveSealedBid(Tender t, User bidder, String bidderName, String amount, String proposal, int days,
                              boolean opened, String tech, String fin, String comb, Integer rank, String status) throws Exception {
        String json = om.writeValueAsString(Map.of("amount", amount, "proposal", proposal, "deliveryDays", days));
        CryptoService.SealedBid sb = crypto.sealBid(t.getId(), json);
        Bid b = new Bid();
        b.setReceiptCode("BID-2026-" + (1000 + (int)(Math.random() * 8999)));
        b.setTender(t); b.setBidder(bidder); b.setBidderName(bidderName);
        b.setSealedCiphertext(sb.ciphertext()); b.setSealedIv(sb.iv()); b.setSealedTag(sb.tag()); b.setBidHash(sb.hash());
        b.setOpened(opened); b.setIntegrityVerified(opened ? Boolean.TRUE : null);
        if (opened) { b.setFinancialAmountEtb(new BigDecimal(amount)); b.setTechnicalProposal(proposal); b.setDeliveryDays(days); }
        if (tech != null) b.setTechnicalScore(new BigDecimal(tech));
        if (fin != null) b.setFinancialScore(new BigDecimal(fin));
        if (comb != null) b.setCombinedScore(new BigDecimal(comb));
        b.setRankPosition(rank); b.setStatus(status);
        return bidRepo.save(b);
    }
}
