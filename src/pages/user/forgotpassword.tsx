
import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";

import background from "../../assets/bgforotp.svg";
import person from "../../assets/forgotpasswordgurl.svg";
import { supabase } from "../../lib/supabase";

export default function ForgotPassword() {
    const navigate = useNavigate();

    const [email, setEmail] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = async (
        event: FormEvent<HTMLFormElement>
    ) => {
        event.preventDefault();

        setError("");
        setSuccess("");

        const normalizedEmail = email.trim().toLowerCase();

        if (!normalizedEmail) {
            setError("Please enter your email address.");
            return;
        }

        // Basic email validation. Supabase supports more than Gmail.
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            setError("Please enter a valid email address.");
            return;
        }

        setIsSubmitting(true);

        try {
            const { error: resetError } =
                await supabase.auth.resetPasswordForEmail(
                    normalizedEmail,
                    {
                        redirectTo: `${window.location.origin}/resetpassword`,
                    }
                );

            if (resetError) {
                throw resetError;
            }

            // Use a generic message so the page does not reveal
            // whether an email address has an account.
            setSuccess(
                "If an account exists with this email, a password reset link has been sent. Please check your inbox."
            );
        } catch (submitError) {
            console.error("Forgot password error:", submitError);

            setError(
                "Unable to send the reset email right now. Please try again."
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

            {/* Forgot Password Card */}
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
                    {/* Heading */}
                    <div className="text-center">
                        <h1 className="text-2xl font-extrabold text-black sm:text-[28px]">
                            Set New Password
                        </h1>

                        <p className="mt-1 text-xs leading-[18px] text-black sm:text-[13px]">
                            No worries! Enter your email and we will send you
                            a link to reset your password.
                        </p>
                    </div>

                    {/* Form */}
                    <form
                        onSubmit={handleSubmit}
                        className="mt-5 sm:mt-6"
                    >
                        <div>
                            <input
                                type="email"
                                name="email"
                                value={email}
                                onChange={(event) => {
                                    setEmail(event.target.value);
                                    setError("");
                                    setSuccess("");
                                }}
                                placeholder="Email:"
                                autoComplete="email"
                                aria-label="Email address"
                                aria-invalid={Boolean(error)}
                                required
                                disabled={isSubmitting}
                                className={`
                                    h-[46px] w-full
                                    rounded-full
                                    border
                                    bg-white
                                    px-3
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
                                    ${
                                        error
                                            ? "border-red-500"
                                            : "border-[#A5A5A5]"
                                    }
                                `}
                            />

                            {/* Error Message */}
                            {error && (
                                <p
                                    role="alert"
                                    className="
                                        mt-2
                                        break-words
                                        text-center
                                        text-xs leading-relaxed
                                        text-red-600
                                    "
                                >
                                    {error}
                                </p>
                            )}

                            {/* Success Message */}
                            {success && (
                                <p
                                    role="status"
                                    className="
                                        mt-2
                                        break-words
                                        text-center
                                        text-xs leading-relaxed
                                        text-green-700
                                    "
                                >
                                    {success}
                                </p>
                            )}
                        </div>

                        {/* Send Reset Link */}
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="
                                mt-4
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

                                sm:mt-5 sm:h-[44px]
                                lg:h-[40px]
                            "
                        >
                            {isSubmitting
                                ? "Sending..."
                                : "Send Reset Link"}
                        </button>
                    </form>

                    {/* Back to Sign In */}
                    <button
                        type="button"
                        onClick={() => navigate("/signin")}
                        className="
                            mt-3
                            inline-flex
                            min-h-[44px]
                            items-center justify-center
                            self-center
                            text-center
                            text-[12px]
                            text-[#6254F5]
                            underline underline-offset-2
                            transition
                            hover:text-[#4938D8]

                            sm:mt-4
                        "
                    >
                        Back to Sign In
                    </button>
                </div>
            </section>
        </main>
    );
}
