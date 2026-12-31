package com.uarefake.solvex;

import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** Local, read-only matching of a customer's question to native app sections. */
public final class DaisyNativeQuestions {
    private static final Set<String> STOP = new HashSet<>(Arrays.asList(
            "a", "an", "and", "are", "can", "could", "do", "does", "find", "for", "go",
            "help", "how", "i", "in", "is", "it", "me", "my", "of", "on", "please", "show",
            "daisy", "the", "to", "where", "what", "with",
            "would", "you", "your", "take", "need", "want", "tell", "about", "this"));

    private DaisyNativeQuestions() { }

    public static String aliases(String title) {
        switch (title) {
            case "Sign in": return "login log in signin account authentication";
            case "Problem title": return "title name heading";
            case "Industry": return "industry sector manufacturing";
            case "Problem description": return "description describe issue problem";
            case "Constraints": return "constraints requirements budget compliance";
            case "Expected outcome": return "outcome result expected goal";
            case "Supporting documents": return "documents document files file attachments attachment upload uploads pdf image";
            case "Save draft": return "save draft drafts offline";
            case "Submit problem": return "submit submission send queue";
            case "Job status and receipts": return "job jobs status receipt receipts progress proof verification";
            case "File transfer": return "share sharing bluetooth transfer";
            case "Marketplace": return "marketplace market products product catalog store";
            default: return title;
        }
    }

    public static int match(String question, List<String> titles) {
        if (question == null || titles == null) return -1;
        String normalized = question.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", " ").trim();
        if (normalized.isEmpty() || normalized.length() > 500) return -1;
        Set<String> words = new HashSet<>(Arrays.asList(normalized.split(" ")));
        words.removeAll(STOP);
        int best = -1;
        int bestScore = 0;
        for (int i = 0; i < titles.size(); i++) {
            String title = titles.get(i);
            Set<String> candidates = new HashSet<>(Arrays.asList(
                    (title + " " + aliases(title)).toLowerCase(Locale.ROOT)
                            .replaceAll("[^a-z0-9]+", " ").trim().split(" ")));
            int score = 0;
            for (String word : words) if (candidates.contains(word)) score += 2;
            if (score > 0 && normalized.contains(title.toLowerCase(Locale.ROOT))) score += 3;
            if (score > bestScore) {
                best = i;
                bestScore = score;
            }
        }
        return best;
    }
}
