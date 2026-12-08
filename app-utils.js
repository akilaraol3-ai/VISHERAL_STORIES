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

    root.VishUtils = Object.freeze({ formatStoryDuration, escapeChatHtml });
})(typeof window !== "undefined" ? window : globalThis);
