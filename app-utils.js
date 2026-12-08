(function (root) {
    "use strict";

    function formatStoryDuration(minutes) {
        const value = Number(minutes);
        if (!Number.isFinite(value) || value <= 0) return "Уточняется";
        if (value < 60) return "≈ " + value + " мин";
        const hours = value / 60;
        return "≈ " + (Number.isInteger(hours) ? hours : hours.toFixed(1).replace(".", ",")) + " ч";
    }

    function escapeChatHtml(value) {
        return String(value ?? "").replace(/[&<>"']/g, function (char) {
            return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char];
        });
    }


    // Detect common profanity, including basic leetspeak and Latin/Cyrillic lookalikes.
    function containsProfanity(value) {
        const input = String(value ?? "");
        const normalize = function (text) {
            return text.toLowerCase()
                .normalize("NFKD")
                .replace(/[ё]/g, "е")
                .replace(/[0]/g, "о")
                .replace(/[1!]/g, "и")
                .replace(/[3]/g, "з")
                .replace(/[4]/g, "ч")
                .replace(/[6]/g, "б")
                .replace(/[7]/g, "т")
                .replace(/[@]/g, "а")
                .replace(/[^\p{L}\p{N}]/gu, "");
        };

        const lookalikes = input.toLowerCase()
            .replace(/[a]/g, "а").replace(/[c]/g, "с")
            .replace(/[e]/g, "е").replace(/[o]/g, "о")
            .replace(/[p]/g, "р").replace(/[x]/g, "х")
            .replace(/[y]/g, "у").replace(/[k]/g, "к")
            .replace(/[m]/g, "м").replace(/[t]/g, "т")
            .replace(/[h]/g, "н");

        const normalized = normalize(input);
        const mixedNormalized = normalize(lookalikes);
        const russianRoots = [
            "хуй", "хуе", "хуя", "хуи", "хуйн", "хер",
            "пизд", "пезд", "еба", "ебл", "ебн", "ебу", "ебо", "ебт",
            "бля", "бляд", "мудил", "мудоз", "гандон", "залуп",
            "шлюх", "сука", "сучар", "пидор", "пидар", "педик",
            "долбо", "чмош", "мраз", "гнид", "выбляд", "уеб",
            "заеб", "наеб", "охуе", "охуи", "нахуй", "похуй"
        ];
        const englishRoots = [
            "fuck", "fck", "shit", "bitch", "dick", "cunt",
            "asshole", "motherfucker", "bastard", "whore",
            "hui", "huy", "pizd", "pizda", "ebat", "blya",
            "suka", "nahui", "pohui", "zalupa", "pidor", "mudak"
        ];

        return russianRoots.some(root =>
            normalized.includes(root) || mixedNormalized.includes(root)
        ) || englishRoots.some(root => normalized.includes(root));
    }

    root.VishUtils = Object.freeze({ formatStoryDuration, escapeChatHtml, containsProfanity });
})(typeof window !== "undefined" ? window : globalThis);
