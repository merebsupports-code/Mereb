package et.addisbridge.util;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public final class AppUtil {
    private static final SecureRandom RANDOM = new SecureRandom();
    private AppUtil() {}

    public static String generateCode(String prefix) {
        int yr = LocalDate.now().getYear();
        int num = 10000 + RANDOM.nextInt(89999);
        return prefix + "-" + yr + "-" + num;
    }

    public static String initials(String fullName) {
        if (fullName == null || fullName.isBlank()) return "AB";
        String[] parts = fullName.trim().split("\\s+");
        if (parts.length == 1) return parts[0].substring(0, Math.min(2, parts[0].length())).toUpperCase();
        return (parts[0].substring(0, 1) + parts[parts.length - 1].substring(0, 1)).toUpperCase();
    }

    public static String slugify(String input) {
        if (input == null) return "";
        return input.toLowerCase().trim()
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-|-$", "");
    }

    /**
     * Ethiopian personal employment income tax brackets (monthly ETB, Proclamation 979/2016)
     * plus 7% employee pension contribution.
     */
    public static BigDecimal calculateEthiopianIncomeTax(BigDecimal taxableMonthlyEtb) {
        double x = taxableMonthlyEtb.doubleValue();
        double tax;
        if (x <= 600) tax = 0;
        else if (x <= 1650) tax = x * 0.10 - 60;
        else if (x <= 3200) tax = x * 0.15 - 142.50;
        else if (x <= 5250) tax = x * 0.20 - 302.50;
        else if (x <= 7800) tax = x * 0.25 - 565;
        else if (x <= 10900) tax = x * 0.30 - 955;
        else tax = x * 0.35 - 1500;
        return BigDecimal.valueOf(Math.max(0, tax)).setScale(2, RoundingMode.HALF_UP);
    }

    public static BigDecimal calculateEmployeePension(BigDecimal grossSalaryEtb) {
        return grossSalaryEtb.multiply(new BigDecimal("0.07")).setScale(2, RoundingMode.HALF_UP);
    }

    public static Map<String, Object> pagedResponse(List<Map<String, Object>> items, long total, int page, int size) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("items", items);
        map.put("total", total);
        map.put("page", page);
        map.put("size", size);
        map.put("totalPages", Math.max(1, (int) Math.ceil((double) total / Math.max(1, size))));
        return map;
    }

    public static int safeInt(Integer v, int fallback, int min, int max) {
        if (v == null) return fallback;
        return Math.max(min, Math.min(max, v));
    }

    public static BigDecimal toBigDecimal(Object val) {
        if (val == null) return BigDecimal.ZERO;
        if (val instanceof BigDecimal bd) return bd;
        return new BigDecimal(String.valueOf(val));
    }
}
