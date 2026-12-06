import { useEffect, useState } from "react";

import { supabase } from "../../lib/supabase";
import {
    GOOGLE_OAUTH_POPUP_MESSAGE_SOURCE,
    writeGoogleOAuthPopupResult,
} from "../../lib/googleOAuthPopup";

// =========================================================
// GOOGLE OAUTH POPUP CALLBACK
// =========================================================

export default function GoogleAuthCallback() {
    const [message, setMessage] = useState("Finishing Google sign-in...");
    const [hasError, setHasError] = useState(false);

    useEffect(() => {
        let isActive = true;
        let closeTimer: number | undefined;

        const searchParams = new URLSearchParams(window.location.search);
        const hashParams = new URLSearchParams(
            window.location.hash.replace(/^#/, "")
        );

        const isPopup = searchParams.get("popup") === "1";
        const attemptId = searchParams.get("attempt");

        const notifyOpener = (
            status: "success" | "error",
            resultAttemptId: string,
            resultMessage?: string
        ) => {
            try {
                window.opener?.postMessage(
                    {
                        source: GOOGLE_OAUTH_POPUP_MESSAGE_SOURCE,
                        type: "result",
                        attemptId: resultAttemptId,
                        status,
                        ...(resultMessage ? { message: resultMessage } : {}),
                    },
                    window.location.origin
                );
            } catch (error) {
                // The local-storage result is the primary fallback when
                // browser opener isolation prevents postMessage.
                console.warn("Unable to notify the sign-in window:", error);
            }
        };

        const finishWithError = (
            resultAttemptId: string,
            resultMessage: string
        ) => {
            if (!isActive) return;

            writeGoogleOAuthPopupResult({
                attemptId: resultAttemptId,
                status: "error",
                message: resultMessage,
            });

            notifyOpener("error", resultAttemptId, resultMessage);
            setHasError(true);
            setMessage(resultMessage);

            closeTimer = window.setTimeout(() => {
                window.close();
            }, 1200);
        };

        const finishSuccessfully = async (resultAttemptId: string) => {
            const { data, error } = await supabase.auth.getSession();

            if (!isActive) return;

            if (error || !data.session) {
                finishWithError(
                    resultAttemptId,
                    "Google sign-in could not be completed. Please close this window and try again."
                );
                return;
            }

            // Remove OAuth callback parameters and any URL fragment after
            // Supabase has processed the callback and stored the session.
            window.history.replaceState(
                null,
                document.title,
                window.location.pathname
            );

            writeGoogleOAuthPopupResult({
                attemptId: resultAttemptId,
                status: "success",
            });

            notifyOpener("success", resultAttemptId);
            setHasError(false);
            setMessage("Google sign-in successful. This window will close automatically.");

            closeTimer = window.setTimeout(() => {
                window.close();
            }, 700);
        };

        if (!isPopup || !attemptId) {
            setHasError(true);
            setMessage(
                "This page is only used to complete Google sign-in. You can close this window."
            );
            return () => {
                isActive = false;
            };
        }

        const oauthError =
            searchParams.get("error_description") ||
            searchParams.get("error") ||
            hashParams.get("error_description") ||
            hashParams.get("error");

        if (oauthError) {
            finishWithError(
                attemptId,
                "Google sign-in was cancelled or could not be completed. Please try again."
            );
        } else {
            void finishSuccessfully(attemptId).catch((error: unknown) => {
                console.error("Google OAuth callback error:", error);

                finishWithError(
                    attemptId,
                    "Unable to finish Google sign-in. Please close this window and try again."
                );
            });
        }

        return () => {
            isActive = false;

            if (closeTimer !== undefined) {
                window.clearTimeout(closeTimer);
            }
        };
    }, []);

    return (
        <main className="flex min-h-screen items-center justify-center bg-[#F7FAFE] px-6">
            <section
                className="w-full max-w-md rounded-2xl border border-blue-100 bg-white p-8 text-center shadow-sm"
                aria-live="polite"
            >
                <div
                    className={`mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full ${
                        hasError ? "bg-red-50 text-red-600" : "bg-blue-50 text-[#164B9B]"
                    }`}
                >
                    {hasError ? (
                        <span className="text-xl font-bold" aria-hidden="true">
                            !
                        </span>
                    ) : (
                        <span
                            className="h-6 w-6 animate-spin rounded-full border-2 border-blue-200 border-t-[#164B9B]"
                            aria-hidden="true"
                        />
                    )}
                </div>

                <h1 className="text-xl font-bold text-[#164B9B]">
                    {hasError ? "Google sign-in" : "Completing sign-in"}
                </h1>

                <p className="mt-2 text-sm text-slate-600">{message}</p>

                {hasError && (
                    <p className="mt-4 text-xs text-slate-500">
                        You may close this window and return to the sign-in page.
                    </p>
                )}
            </section>
        </main>
    );
}
