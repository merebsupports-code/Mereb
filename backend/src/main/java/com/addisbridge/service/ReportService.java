package com.addisbridge.service;

import com.lowagie.text.*;
import com.lowagie.text.pdf.*;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Generates real binary PDF reports (OpenPDF) and Excel SpreadsheetML (.xls) files.
 */
@Service
public class ReportService {

    public byte[] buildPdfTable(String title, String subtitle, List<String> headers, List<List<String>> rows) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        Document doc = new Document(PageSize.A4.rotate(), 32, 32, 36, 36);
        PdfWriter.getInstance(doc, out);
        doc.open();

        Font brandFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 18, new Color(15, 23, 42));
        Font subFont = FontFactory.getFont(FontFactory.HELVETICA, 9.5f, new Color(100, 116, 139));
        Font hFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9, Color.WHITE);
        Font cFont = FontFactory.getFont(FontFactory.HELVETICA, 8.5f, new Color(30, 41, 59));

        doc.add(new Paragraph("AddisBridge — " + title, brandFont));
        doc.add(new Paragraph(subtitle + "  |  Generated: " + LocalDateTime.now().withNano(0), subFont));
        doc.add(new Paragraph(" "));

        PdfPTable table = new PdfPTable(headers.size());
        table.setWidthPercentage(100);
        for (String h : headers) {
            PdfPCell cell = new PdfPCell(new Phrase(h, hFont));
            cell.setBackgroundColor(new Color(15, 118, 110));
            cell.setPadding(6);
            table.addCell(cell);
        }
        int idx = 0;
        for (List<String> row : rows) {
            Color bg = (idx++ % 2 == 1) ? new Color(248, 250, 252) : Color.WHITE;
            for (String v : row) {
                PdfPCell cell = new PdfPCell(new Phrase(v == null ? "—" : v, cFont));
                cell.setBackgroundColor(bg);
                cell.setPadding(5);
                table.addCell(cell);
            }
        }
        doc.add(table);
        doc.close();
        return out.toByteArray();
    }

    public byte[] buildPdfLetter(String title, String bodyText, String footerHash) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        Document doc = new Document(PageSize.A4, 48, 48, 52, 48);
        PdfWriter.getInstance(doc, out);
        doc.open();
        doc.add(new Paragraph("AddisBridge — Integrated Recruitment & E-Bidding Portal",
                FontFactory.getFont(FontFactory.HELVETICA_BOLD, 12, new Color(15, 118, 110))));
        doc.add(new Paragraph(title, FontFactory.getFont(FontFactory.HELVETICA_BOLD, 17, new Color(15, 23, 42))));
        doc.add(new Paragraph(" "));
        doc.add(new Paragraph(bodyText, FontFactory.getFont(FontFactory.TIMES_ROMAN, 11.5f, new Color(30, 41, 59))));
        if (footerHash != null && !footerHash.isBlank()) {
            doc.add(new Paragraph(" "));
            doc.add(new Paragraph("SHA-256 Verification Hash: " + footerHash,
                    FontFactory.getFont(FontFactory.COURIER, 8, new Color(100, 116, 139))));
        }
        doc.close();
        return out.toByteArray();
    }

    /** Generates Excel-native SpreadsheetML (.xls) with styled bold headers. */
    public byte[] buildExcel(String sheetName, List<String> headers, List<List<String>> rows) {
        StringBuilder xml = new StringBuilder();
        xml.append("<?xml version=\"1.0\"?><?mso-application progid=\"Excel.Sheet\"?>")
           .append("<Workbook xmlns=\"urn:schemas-microsoft-com:office:spreadsheet\" xmlns:ss=\"urn:schemas-microsoft-com:office:spreadsheet\">")
           .append("<Styles><Style ss:ID=\"hdr\"><Font ss:Bold=\"1\" ss:Color=\"#FFFFFF\"/><Interior ss:Color=\"#0F766E\" ss:Pattern=\"Solid\"/></Style></Styles>")
           .append("<Worksheet ss:Name=\"").append(xmlEsc(sheetName)).append("\"><Table>");
        xml.append("<Row>");
        for (String h : headers) xml.append("<Cell ss:StyleID=\"hdr\"><Data ss:Type=\"String\">").append(xmlEsc(h)).append("</Data></Cell>");
        xml.append("</Row>");
        for (List<String> row : rows) {
            xml.append("<Row>");
            for (String v : row) {
                String safe = v == null ? "" : v;
                if (!safe.isEmpty() && "=+-@".indexOf(safe.charAt(0)) >= 0) safe = "'" + safe;
                xml.append("<Cell><Data ss:Type=\"String\">").append(xmlEsc(safe)).append("</Data></Cell>");
            }
            xml.append("</Row>");
        }
        xml.append("</Table></Worksheet></Workbook>");
        return xml.toString().getBytes(StandardCharsets.UTF_8);
    }

    private String xmlEsc(String s) {
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;");
    }
}
