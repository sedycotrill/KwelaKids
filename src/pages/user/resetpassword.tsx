
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";

import background from "../../assets/bgforotp.svg";
import person from "../../assets/forgotpasswordgurl.svg";
import { supabase } from "../../lib/supabase";

export default function ResetPassword() {
    const navigate = useNavigate();

    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const [error, setError] = useState("");
    const [isCheckingSession, setIsCheckingSession] = useState(true);
    const [hasRecoverySession, setHasRecoverySession] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Check whether Supabase established a session from the recovery link.
    useEffect(() => {
        let isMounted = true;

        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange(
            (_event, session) => {
                if (!isMounted) return;

                setHasRecoverySession(Boolean(session));
                setIsCheckingSession(false);
            }
        );

        const checkSession = async () => {
            try {
                const { data, error: sessionError } =
                    await supabase.auth.getSession();

                if (sessionError) throw sessionError;

                if (!isMounted) return;

                setHasRecoverySession(Boolean(data.session));
            } catch (sessionError) {
                console.error(
                    "Recovery session check failed:",
                    sessionError
                );

                if (isMounted) {
                    setHasRecoverySession(false);
                }
            } finally {
                if (isMounted) {
                    setIsCheckingSession(false);
                }
            }
        };

        void checkSession();

        return () => {
            isMounted = false;
            subscription.unsubscribe();
        };
    }, []);

    const handleSubmit = async (
        event: FormEvent<HTMLFormElement>
    ) => {
        event.preventDefault();
        setError("");

        if (!hasRecoverySession) {
            setError(
                "Your reset session is invalid or expired. Please request a new reset link."
            );
            return;
        }

        // Validate minimum password length
        if (password.length < 8) {
            setError("Password must be at least 8 characters long.");
            return;
        }

        // Validate uppercase letter
        if (!/[A-Z]/.test(password)) {
            setError("Password must contain at least one uppercase letter.");
            return;
        }

        // Validate lowercase letter
        if (!/[a-z]/.test(password)) {
            setError("Password must contain at least one lowercase letter.");
            return;
        }

        // Validate number
        if (!/[0-9]/.test(password)) {
            setError("Password must contain at least one number.");
            return;
        }

        // Validate special character
        if (!/[^A-Za-z0-9]/.test(password)) {
            setError("Password must contain at least one special character.");
            return;
        }

        // Validate password confirmation
        if (password !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        setIsSubmitting(true);

        try {
            // Update the password in Supabase Auth
            const { error: updateError } =
                await supabase.auth.updateUser({
                    password,
                });

            if (updateError) {
                throw updateError;
            }

            // End the recovery session so the learner returns to Sign In.
            const { error: signOutError } =
                await supabase.auth.signOut({
                    scope: "local",
                });

            if (signOutError) {
                console.warn(
                    "Password changed, but local sign-out failed:",
                    signOutError
                );
            }

            navigate("/signin", {
                replace: true,
                state: {
                    passwordReset: true,
                },
            });
        } catch (submitError) {
            console.error("Reset password error:", submitError);

            setError(
                submitError instanceof Error
                    ? submitError.message
                    : "Unable to reset your password. Please try again."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <main className="relative flex min-h-[100svh] w-full items-center justify-center overflow-x-hidden bg-[#F7FAFE] lg:min-h-screen">

            {/* Background Illustration */}
            <img
                src={background}
                alt=""
                aria-hidden="true"
                className="
                    pointer-events-none
                    absolute inset-0 z-0
                    h-full w-full
                    select-none
                    object-cover object-center
                    lg:object-left
                "
            />

            {/* Character Illustration - Above the Card */}
            <img
                src={person}
                alt=""
                aria-hidden="true"
                className="
                    pointer-events-none
                    absolute top-0 left-0 z-10
                    h-auto w-[145vw] max-w-none
                    select-none
                    object-contain object-left-top

                    sm:left-[15vw]
                    sm:w-[100vw]

                    md:left-[24vw]
                    md:w-[75vw]

                    lg:top-auto
                    lg:bottom-0
                    lg:left-auto
                    lg:h-[115%]
                    lg:w-[500%]
                    lg:translate-x-[-100px]
                    lg:translate-y-[20px]
                    lg:object-fill
                    lg:object-bottom
                "
            />

            {/* Reset Password Card */}
            <section
                className="
                    relative z-20
                    mx-auto flex
                    min-h-[100svh]
                    w-full max-w-[480px]
                    items-center justify-center
                    px-4 py-8
                    pt-[65vw]

                    sm:px-6
                    sm:pt-[46vw]

                    md:pt-[35vw]

                    lg:ml-auto
                    lg:mr-[9%]
                    lg:left-[-30px]
                    lg:min-h-screen
                    lg:px-0
                    lg:py-0
                    lg:pt-0
                "
            >
                <div
                    className="
                        flex min-h-[255px] w-full
                        flex-col justify-center
                        rounded-[18px]
                        border border-[#A5A5A5]
                        bg-white
                        px-5 py-7
                        shadow-[0_3px_12px_rgba(0,0,0,0.08)]

                        sm:px-10 sm:py-8
                    "
                >
                    {isCheckingSession ? (
                        <div className="py-8 text-center">
                            <p className="text-sm text-slate-600">
                                Verifying your reset link...
                            </p>
                        </div>
                    ) : !hasRecoverySession ? (
                        <div className="text-center">
                            <h1 className="text-2xl font-extrabold text-black sm:text-[28px]">
                                Reset Link Invalid
                            </h1>

                            <p className="mt-2 text-xs leading-[18px] text-black sm:text-[13px]">
                                This password reset link is invalid or has expired.
                                Please request a new one.
                            </p>

                            <button
                                type="button"
                                onClick={() => navigate("/forgotpassword")}
                                className="
                                    mt-6
                                    h-[46px] w-full
                                    rounded-full
                                    bg-[#6254F5]
                                    text-[13px] font-bold text-white
                                    shadow-[0_2px_3px_rgba(0,0,0,0.25)]
                                    transition
                                    hover:bg-[#5142E5]
                                    sm:h-[44px]
                                    lg:h-[40px]
                                "
                            >
                                Request New Reset Link
                            </button>
                        </div>
                    ) : (
                        <>
                            {/* Heading */}
                            <div className="text-center">
                                <h1 className="text-2xl font-extrabold text-black sm:text-[28px]">
                                    Set New Password
                                </h1>

                                <p className="mt-1 text-xs leading-[18px] text-black sm:text-[13px]">
                                    Must be at least 8 characters
                                </p>
                            </div>

                            {/* Form */}
                            <form
                                onSubmit={handleSubmit}
                                className="mt-5 sm:mt-6"
                            >

                                {/* New Password */}
                                <div className="relative">
                                    <input
                                        type={showPassword ? "text" : "password"}
                                        name="password"
                                        value={password}
                                        onChange={(event) => {
                                            setPassword(event.target.value);
                                            setError("");
                                        }}
                                        placeholder="New Password:"
                                        autoComplete="new-password"
                                        aria-label="New password"
                                        aria-invalid={Boolean(error)}
                                        required
                                        disabled={isSubmitting}
                                        className="
                                            h-[46px] w-full
                                            rounded-full
                                            border border-[#A5A5A5]
                                            bg-white
                                            px-3 pr-12
                                            text-[13px] text-black
                                            shadow-[0_2px_4px_rgba(0,0,0,0.18)]
                                            outline-none
                                            transition
                                            placeholder:text-black
                                            focus:border-[#6254F5]
                                            focus:ring-2
                                            focus:ring-[#6254F5]/20
                                            sm:h-[44px]
                                            lg:h-[42px]
                                        "
                                    />

                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        aria-label={
                                            showPassword
                                                ? "Hide password"
                                                : "Show password"
                                        }
                                        className="
                                            absolute right-1 top-1/2
                                            flex h-11 w-11
                                            -translate-y-1/2
                                            items-center justify-center
                                            text-black
                                        "
                                    >
                                        {showPassword ? (
                                            <EyeOff size={16} />
                                        ) : (
                                            <Eye size={16} />
                                        )}
                                    </button>
                                </div>

                                {/* Confirm Password */}
                                <div className="relative mt-4 sm:mt-5">
                                    <input
                                        type={showConfirmPassword ? "text" : "password"}
                                        name="confirmPassword"
                                        value={confirmPassword}
                                        onChange={(event) => {
                                            setConfirmPassword(event.target.value);
                                            setError("");
                                        }}
                                        placeholder="Confirm Password:"
                                        autoComplete="new-password"
                                        aria-label="Confirm password"
                                        aria-invalid={Boolean(error)}
                                        required
                                        disabled={isSubmitting}
                                        className="
                                            h-[46px] w-full
                                            rounded-full
                                            border border-[#A5A5A5]
                                            bg-white
                                            px-3 pr-12
                                            text-[13px] text-black
                                            shadow-[0_2px_4px_rgba(0,0,0,0.18)]
                                            outline-none
                                            transition
                                            placeholder:text-black
                                            focus:border-[#6254F5]
                                            focus:ring-2
                                            focus:ring-[#6254F5]/20
                                            sm:h-[44px]
                                            lg:h-[42px]
                                        "
                                    />

                                    <button
                                        type="button"
                                        onClick={() =>
                                            setShowConfirmPassword(!showConfirmPassword)
                                        }
                                        aria-label={
                                            showConfirmPassword
                                                ? "Hide confirm password"
                                                : "Show confirm password"
                                        }
                                        className="
                                            absolute right-1 top-1/2
                                            flex h-11 w-11
                                            -translate-y-1/2
                                            items-center justify-center
                                            text-black
                                        "
                                    >
                                        {showConfirmPassword ? (
                                            <EyeOff size={16} />
                                        ) : (
                                            <Eye size={16} />
                                        )}
                                    </button>
                                </div>

                                {/* Error Message */}
                                {error && (
                                    <p
                                        role="alert"
                                        className="
                                            mt-3
                                            break-words
                                            text-center
                                            text-xs leading-relaxed
                                            text-red-600
                                        "
                                    >
                                        {error}
                                    </p>
                                )}

                                {/* Reset Password Button */}
                                <button
                                    type="submit"
                                    disabled={isSubmitting}
                                    className="
                                        mt-5
                                        h-[46px] w-full
                                        rounded-full
                                        bg-[#6254F5]
                                        text-[13px] font-bold text-white
                                        shadow-[0_2px_3px_rgba(0,0,0,0.25)]
                                        transition
                                        hover:bg-[#5142E5]
                                        focus:outline-none
                                        focus:ring-2
                                        focus:ring-[#6254F5]
                                        focus:ring-offset-2
                                        disabled:cursor-not-allowed
                                        disabled:opacity-60

                                        sm:mt-6 sm:h-[44px]
                                        lg:h-[40px]
                                    "
                                >
                                    {isSubmitting
                                        ? "Updating Password..."
                                        : "Reset Password"}
                                </button>
                            </form>
                        </>
                    )}
                </div>
            </section>
        </main>
    );
}
