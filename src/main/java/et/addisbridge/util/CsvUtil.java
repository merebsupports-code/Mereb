package et.addisbridge.util;

import java.util.List;
import java.util.Map;

/**
 * Safe CSV builder that defends against spreadsheet formula injection (CWE-1236).
 */
public final class CsvUtil {
    private CsvUtil() {}

    public static String toCsv(List<String> headers, List<Map<String, Object>> rows, List<String> keys) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < headers.size(); i++) {
            if (i > 0) sb.append(',');
            sb.append(escape(headers.get(i)));
        }
        sb.append('\n');
        for (Map<String, Object> row : rows) {
            for (int i = 0; i < keys.size(); i++) {
                if (i > 0) sb.append(',');
                Object val = row.get(keys.get(i));
                sb.append(escape(val == null ? "" : String.valueOf(val)));
            }
            sb.append('\n');
        }
        return sb.toString();
    }

    private static String escape(String value) {
        if (value == null) return "";
        String safe = value;
        if (!safe.isEmpty()) {
            char first = safe.charAt(0);
            if (first == '=' || first == '+' || first == '-' || first == '@' || first == '\t' || first == '\r') {
                safe = "'" + safe;
            }
        }
        boolean needsQuotes = safe.contains(",") || safe.contains("\"") || safe.contains("\n") || safe.contains("\r");
        if (needsQuotes) {
            return "\"" + safe.replace("\"", "\"\"") + "\"";
        }
        return safe;
    }
}
