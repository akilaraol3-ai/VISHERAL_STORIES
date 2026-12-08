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

    function getWeekBoundsForTimeZone(timeZone, now = new Date()) {
        const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
        const part = type => Number(parts.find(item => item.type === type)?.value);
        const localDate = new Date(Date.UTC(part("year"), part("month") - 1, part("day")));
        localDate.setUTCDate(localDate.getUTCDate() - ((localDate.getUTCDay() + 6) % 7));
        const toUtc = date => {
            const target = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
            let guess = target;
            for (let i = 0; i < 4; i++) {
                const p = new Intl.DateTimeFormat("en-CA", { timeZone, year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit", second:"2-digit", hourCycle:"h23" }).formatToParts(new Date(guess));
                const value = type => Number(p.find(item => item.type === type)?.value);
                const represented = Date.UTC(value("year"), value("month") - 1, value("day"), value("hour"), value("minute"), value("second"));
                guess += target - represented;
            }
            return new Date(guess);
        };
        const nextMonday = new Date(localDate);
        nextMonday.setUTCDate(nextMonday.getUTCDate() + 7);
        return { start: toUtc(localDate), end: toUtc(nextMonday), localMonday: localDate };
    }

    function zonedDateTimeInputToUtc(value, timeZone) {
        const match = String(value || "").match(/^(\\d{4})-(\\d{2})-(\\d{2})T(\\d{2}):(\\d{2})$/);
        if (!match) return new Date(NaN);
        const [, y, m, d, h, min] = match.map((item, index) => index ? Number(item) : item);
        const target = Date.UTC(y, m - 1, d, h, min);
        let guess = target;
        for (let i = 0; i < 4; i++) {
            const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit", second:"2-digit", hourCycle:"h23" }).formatToParts(new Date(guess));
            const part = type => Number(parts.find(item => item.type === type)?.value);
            const represented = Date.UTC(part("year"), part("month") - 1, part("day"), part("hour"), part("minute"), part("second"));
            guess += target - represented;
        }
        return new Date(guess);
    }

    root.VishUtils = Object.freeze({ formatStoryDuration, escapeChatHtml, containsProfanity, getWeekBoundsForTimeZone, zonedDateTimeInputToUtc });
})(typeof window !== "undefined" ? window : globalThis);
