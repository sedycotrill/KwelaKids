export const GOOGLE_OAUTH_POPUP_MESSAGE_SOURCE = "kwelakids-google-oauth-popup";

const GOOGLE_OAUTH_POPUP_RESULT_PREFIX = "kwelakids_google_oauth_popup_result:";

export type GoogleOAuthPopupResult = {
    attemptId: string;
    status: "success" | "error";
    message?: string;
    completedAt: number;
};

export type GoogleOAuthPopupMessage = {
    source: typeof GOOGLE_OAUTH_POPUP_MESSAGE_SOURCE;
    type: "result";
    attemptId: string;
    status: "success" | "error";
    message?: string;
};

export function createGoogleOAuthAttemptId(): string {
    if (typeof window === "undefined" || !window.crypto?.getRandomValues) {
        throw new Error("Secure browser randomness is unavailable.");
    }

    if (typeof window.crypto.randomUUID === "function") {
        return window.crypto.randomUUID();
    }

    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);

    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function getResultKey(attemptId: string): string {
    return `${GOOGLE_OAUTH_POPUP_RESULT_PREFIX}${attemptId}`;
}

export function writeGoogleOAuthPopupResult(
    result: Omit<GoogleOAuthPopupResult, "completedAt">
): boolean {
    try {
        const completeResult: GoogleOAuthPopupResult = {
            ...result,
            completedAt: Date.now(),
        };

        window.localStorage.setItem(
            getResultKey(result.attemptId),
            JSON.stringify(completeResult)
        );

        return true;
    } catch (error) {
        console.warn("Unable to store Google popup result:", error);
        return false;
    }
}

export function readGoogleOAuthPopupResult(
    attemptId: string
): GoogleOAuthPopupResult | null {
    try {
        const rawResult = window.localStorage.getItem(getResultKey(attemptId));

        if (!rawResult) {
            return null;
        }

        const parsed: unknown = JSON.parse(rawResult);

        if (
            typeof parsed !== "object" ||
            parsed === null ||
            !("attemptId" in parsed) ||
            !("status" in parsed) ||
            !("completedAt" in parsed)
        ) {
            return null;
        }

        const result = parsed as GoogleOAuthPopupResult;

        if (
            result.attemptId !== attemptId ||
            (result.status !== "success" && result.status !== "error") ||
            typeof result.completedAt !== "number"
        ) {
            return null;
        }

        return result;
    } catch (error) {
        console.warn("Unable to read Google popup result:", error);
        return null;
    }
}

export function clearGoogleOAuthPopupResult(attemptId: string): void {
    try {
        window.localStorage.removeItem(getResultKey(attemptId));
    } catch (error) {
        console.warn("Unable to clear Google popup result:", error);
    }
}
