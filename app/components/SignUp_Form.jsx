"use client";

import { useRef, useState } from "react";
import axios from "axios";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MdEmail } from "react-icons/md";
import {
  FaPhone,
  FaUserLarge,
  FaUserPlus,
} from "react-icons/fa6";
import { toast } from "react-toastify";

import { useLanguage } from "../../context/LanguageContext";
import { useFeature } from "../../context/AppConfigContext";
import { resolveLanguage } from "../../utils/languageUtils";
import { clearUserScopedCaches } from "../../lib/pwa/client";
import { notifyAuthChanged } from "../../utils/authEvents";
import { getReturnUrlFromLocation } from "../../utils/authRedirect";
import { reportApiFailure } from "../../utils/connectivityStore";

import AuthHeading from "./auth/AuthHeading";
import { AuthInput } from "./auth/AuthField";
import AuthLayout from "./auth/AuthLayout";
import AuthSubmitButton from "./auth/AuthSubmitButton";
import FormAlert from "./auth/FormAlert";
import PasswordRequirements from "./auth/PasswordRequirements";
import {
  AUTH_EMAIL_PATTERN,
  AUTH_PASSWORD_MAX_LENGTH,
  AUTH_PASSWORD_MIN_LENGTH,
  AUTH_PHONE_PATTERN,
  AUTH_USERNAME_PATTERN,
  extractAuthErrors,
  getPasswordByteLength,
  isBlank,
  pickAuthFieldErrors,
} from "./auth/authValidation";

const INITIAL_VALUES = {
  firstName: "",
  lastName: "",
  email: "",
  username: "",
  phoneNumber: "",
  password: "",
  confirmPassword: "",
};

const FIELD_ORDER = [
  "firstName",
  "lastName",
  "username",
  "phoneNumber",
  "email",
  "password",
  "confirmPassword",
];

export default function SignUp({
  popUp,
  setShowSignIn,
  setShowSignUp,
  setOpenForm,
}) {
  const router = useRouter();
  const { t, locale, setLocale } = useLanguage();
  const registrationEnabled = useFeature(
    "features.customerRegistration.enabled",
  );

  const [values, setValues] = useState(INITIAL_VALUES);
  const [touched, setTouched] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [generalError, setGeneralError] = useState("");
  const [loading, setLoading] = useState(false);

  const firstNameRef = useRef(null);
  const lastNameRef = useRef(null);
  const emailRef = useRef(null);
  const usernameRef = useRef(null);
  const phoneRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmPasswordRef = useRef(null);

  const requiredMessage =
    t("authFieldRequired") || "This field is required.";

  const validateField = (name, value, allValues = values) => {
    switch (name) {
      case "firstName":
      case "lastName":
        return isBlank(value) ? requiredMessage : "";
      case "email":
        if (isBlank(value)) return requiredMessage;
        return AUTH_EMAIL_PATTERN.test(value.trim())
          ? ""
          : t("authInvalidEmail") || "Enter a valid email address.";
      case "username":
        if (isBlank(value)) return requiredMessage;
        return AUTH_USERNAME_PATTERN.test(value.trim())
          ? ""
          : t("authUsernameInvalid") ||
              "Use 3 to 30 characters, start with a letter, end with a letter or number, and use only letters, numbers, dots, underscores or hyphens.";
      case "phoneNumber":
        if (isBlank(value)) return requiredMessage;
        return AUTH_PHONE_PATTERN.test(value)
          ? ""
          : t("authPhoneInvalid") ||
              "Enter a valid Egyptian mobile number.";
      case "password":
        if (!value) return requiredMessage;
        if (
          value.length < AUTH_PASSWORD_MIN_LENGTH ||
          value.length > AUTH_PASSWORD_MAX_LENGTH
        ) {
          return (
            t("authPasswordLength") ||
            `Password must be ${AUTH_PASSWORD_MIN_LENGTH} to ${AUTH_PASSWORD_MAX_LENGTH} characters long.`
          );
        }
        if (getPasswordByteLength(value) > 72) {
          return (
            t("authPasswordByteLimit") ||
            "Password is too long. Use fewer characters."
          );
        }
        return "";
      case "confirmPassword":
        if (!value) return requiredMessage;
        return value === allValues.password
          ? ""
          : t("passwordMismatch") || "Passwords do not match.";
      default:
        return "";
    }
  };

  const focusField = (name) => {
    const refs = {
      firstName: firstNameRef,
      lastName: lastNameRef,
      email: emailRef,
      username: usernameRef,
      phoneNumber: phoneRef,
      password: passwordRef,
      confirmPassword: confirmPasswordRef,
    };

    refs[name]?.current?.focus?.();
  };

  const validateAll = () => {
    const nextErrors = {};

    Object.keys(INITIAL_VALUES).forEach((name) => {
      nextErrors[name] = validateField(name, values[name], values);
    });

    setFieldErrors(nextErrors);
    setTouched(
      FIELD_ORDER.reduce((next, name) => {
        next[name] = true;
        return next;
      }, {}),
    );

    const firstInvalid = FIELD_ORDER.find((name) => nextErrors[name]);
    if (firstInvalid) {
      focusField(firstInvalid);
      return false;
    }

    return true;
  };

  const updateField = (name, value) => {
    const nextValues = { ...values, [name]: value };
    setValues(nextValues);
    setGeneralError("");

    if (touched[name]) {
      setFieldErrors((previous) => ({
        ...previous,
        [name]: validateField(name, value, nextValues),
      }));
    }

    if (name === "password" && touched.confirmPassword) {
      setFieldErrors((previous) => ({
        ...previous,
        confirmPassword: validateField(
          "confirmPassword",
          nextValues.confirmPassword,
          nextValues,
        ),
      }));
    }
  };

  const handleBlur = (name) => {
    setTouched((previous) => ({ ...previous, [name]: true }));
    setFieldErrors((previous) => ({
      ...previous,
      [name]: validateField(name, values[name], values),
    }));
  };

  const applyBackendError = (error) => {
    const extracted = extractAuthErrors(error, t);
    const { fieldErrors: mapped, fallbackGeneral } = pickAuthFieldErrors(
      extracted.fieldErrors,
      FIELD_ORDER,
    );

    if (Object.keys(mapped).length > 0) {
      setFieldErrors((previous) => ({ ...previous, ...mapped }));
      setTouched((previous) => {
        const next = { ...previous };
        Object.keys(mapped).forEach((field) => {
          next[field] = true;
        });
        return next;
      });
      focusField(Object.keys(mapped)[0]);
    }

    const general = extracted.generalError || fallbackGeneral;
    if (general) setGeneralError(general);
  };

  const handleSignUp = async (event) => {
    event.preventDefault();
    if (loading) return;

    setGeneralError("");

    if (!validateAll()) return;

    setLoading(true);

    const payload = {
      username: values.username,
      password: values.password,
      email: values.email,
      firstName: values.firstName,
      lastName: values.lastName,
      repeatPassword: values.confirmPassword,
      phone: values.phoneNumber,
      language: locale,
    };

    let accountCreated = false;

    try {
      const response = await axios.post(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/auth/signup`,
        payload,
        {},
      );

      if (response.data?.success === false) {
        toast.error(response.data?.message || t("somethingWentWrong"));
        return;
      }

      accountCreated = true;

      // Sign the customer in immediately after registration so they can browse
      // and manage their profile while the activation email is pending.
      const loginResponse = await axios.post(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/api/auth/login`,
        {
          username: values.username,
          password: values.password,
        },
        {},
      );

      const details = loginResponse.data.userDetails;
      localStorage.setItem("accessToken", loginResponse.data.accessToken);
      localStorage.setItem("refreshToken", loginResponse.data.refreshToken);
      localStorage.setItem("id", details.userId);
      localStorage.setItem("firstName", details.firstName);
      localStorage.setItem("lastName", details.lastName);
      localStorage.setItem("address", details.address);
      localStorage.setItem("phone", details.phone);
      localStorage.setItem("email", details.email);
      localStorage.setItem("username", details.username);

      const language = resolveLanguage(details.language);
      localStorage.setItem("lang", language);
      setLocale(language);
      localStorage.setItem("role", details.role);
      localStorage.setItem(
        "systemSettingsAccess",
        String(details.systemSettingsAccess === true),
      );

      const governorateId = details.governorate?.governorateId;
      if (governorateId !== undefined && governorateId !== null) {
        localStorage.setItem("governorateId", governorateId);
      } else {
        localStorage.removeItem("governorateId");
      }

      // Refresh the shared header (name, address, cart) right away instead
      // of waiting for a manual page reload.
      notifyAuthChanged();

      await clearUserScopedCaches().catch(() => {});

      toast.success(t("signupActivationEmailSent"), { autoClose: 10000 });

      if (popUp) {
        router.refresh();
        setOpenForm?.(false);
      } else {
        const returnUrl = getReturnUrlFromLocation();
        router.replace(returnUrl || "/");
      }
    } catch (error) {
      reportApiFailure(error);
      if (accountCreated) {
        // The account exists and the activation email was queued, so do not
        // strand the customer on a form that would reject a duplicate signup.
        toast.success(t("signupActivationEmailSent"), { autoClose: 10000 });
        if (popUp) {
          if (setShowSignIn) {
            setShowSignIn(true);
            setShowSignUp?.(false);
          } else {
            setOpenForm?.(false);
          }
        } else {
          router.replace("/signin");
        }
        return;
      }
      applyBackendError(error);
    } finally {
      setLoading(false);
    }
  };

  if (!registrationEnabled) {
    const unavailable = (
      <div className="flex min-h-[280px] w-full flex-col items-center justify-center text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600">
          <FaUserPlus className="h-6 w-6" aria-hidden="true" />
        </span>
        <h2
          id="auth-signup-title"
          className="mt-4 text-xl font-bold text-gray-900"
        >
          {t("registration_unavailable_title")}
        </h2>
        <p className="mt-2 max-w-sm text-sm leading-6 text-gray-500">
          {t("registration_unavailable_description")}
        </p>

        {popUp ? (
          <button
            type="button"
            onClick={() => {
              setShowSignIn?.(true);
              setShowSignUp?.(false);
            }}
            className="mt-6 inline-flex h-11 items-center justify-center rounded-md bg-red-600 px-6 text-sm font-bold text-white transition hover:bg-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:ring-offset-2"
          >
            {t("login")}
          </button>
        ) : (
          <Link
            href="/signin"
            className="mt-6 inline-flex h-11 items-center justify-center rounded-md bg-red-600 px-6 text-sm font-bold text-white transition hover:bg-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:ring-offset-2"
          >
            {t("login")}
          </Link>
        )}
      </div>
    );

    return popUp ? (
      <div className="p-6 sm:p-8">{unavailable}</div>
    ) : (
      <AuthLayout>{unavailable}</AuthLayout>
    );
  }

  const content = (
    <div className="w-full">
      <AuthHeading
        id="auth-signup-title"
        as={popUp ? "h2" : "h1"}
        title={t("create_account")}
        description={t("signupWelcomeMessage")}
        className={popUp ? "pe-10" : ""}
      />

      <form
        className="mt-3 space-y-2.5"
        onSubmit={handleSignUp}
        noValidate
        aria-busy={loading || undefined}
      >
        {generalError ? <FormAlert>{generalError}</FormAlert> : null}

        <div className="grid grid-cols-1 gap-x-4 gap-y-2.5 sm:grid-cols-2">
            <AuthInput
              id="signup-first-name"
              inputRef={firstNameRef}
              label={t("firstName")}
              value={values.firstName}
              onChange={(event) =>
                updateField("firstName", event.target.value)
              }
              onBlur={() => handleBlur("firstName")}
              error={touched.firstName ? fieldErrors.firstName : ""}
              icon={<FaUserLarge />}
              autoComplete="given-name"
              enterKeyHint="next"
              disabled={loading}
              data-autofocus
              required
            />

            <AuthInput
              id="signup-last-name"
              inputRef={lastNameRef}
              label={t("lastName")}
              value={values.lastName}
              onChange={(event) =>
                updateField("lastName", event.target.value)
              }
              onBlur={() => handleBlur("lastName")}
              error={touched.lastName ? fieldErrors.lastName : ""}
              icon={<FaUserLarge />}
              autoComplete="family-name"
              enterKeyHint="next"
              disabled={loading}
              required
            />

          <AuthInput
            id="signup-username"
            inputRef={usernameRef}
            label={t("username")}
            value={values.username}
            onChange={(event) => updateField("username", event.target.value)}
            onBlur={() => handleBlur("username")}
            error={touched.username ? fieldErrors.username : ""}
            hint={t("authUsernameHint")}
            icon={<FaUserLarge />}
            placeholder="ahmed_ali"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="next"
            disabled={loading}
            required
          />

            <AuthInput
              id="signup-phone"
              inputRef={phoneRef}
              label={t("phoneNumber")}
              type="tel"
              value={values.phoneNumber}
              onChange={(event) =>
                updateField(
                  "phoneNumber",
                  event.target.value.replace(/\D/g, "").slice(0, 11),
                )
              }
              onBlur={() => handleBlur("phoneNumber")}
              error={touched.phoneNumber ? fieldErrors.phoneNumber : ""}
              icon={<FaPhone />}
              placeholder="01XXXXXXXXX"
              autoComplete="tel-national"
              inputMode="tel"
              enterKeyHint="next"
              disabled={loading}
              required
            />

          <AuthInput
            id="signup-email"
            inputRef={emailRef}
            label={t("email")}
            type="email"
            value={values.email}
            onChange={(event) => updateField("email", event.target.value)}
            onBlur={() => handleBlur("email")}
            error={touched.email ? fieldErrors.email : ""}
            icon={<MdEmail />}
            placeholder="name@example.com"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="next"
            disabled={loading}
            className="sm:col-span-2"
            required
          />

            <AuthInput
              id="signup-password"
              inputRef={passwordRef}
              label={t("password")}
              type="password"
              value={values.password}
              onChange={(event) =>
                updateField("password", event.target.value)
              }
              onBlur={() => handleBlur("password")}
              error={touched.password ? fieldErrors.password : ""}
              autoComplete="new-password"
              enterKeyHint="next"
              disabled={loading}
              required
            />

            <AuthInput
              id="signup-confirm-password"
              inputRef={confirmPasswordRef}
              label={t("confirmPassword")}
              type="password"
              value={values.confirmPassword}
              onChange={(event) =>
                updateField("confirmPassword", event.target.value)
              }
              onBlur={() => handleBlur("confirmPassword")}
              error={
                touched.confirmPassword
                  ? fieldErrors.confirmPassword
                  : ""
              }
              autoComplete="new-password"
              enterKeyHint="done"
              disabled={loading}
              required
            />
          </div>

          <PasswordRequirements
            password={values.password}
            confirmPassword={values.confirmPassword}
          />

        <AuthSubmitButton
          loading={loading}
          label={t("create_account")}
          loadingLabel={t("creating_account")}
        />
      </form>

      <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-center text-sm text-gray-500">
        <span>{t("authAlreadyHaveAccount")}</span>
        {popUp ? (
          <button
            type="button"
            onClick={() => {
              setShowSignIn?.(true);
              setShowSignUp?.(false);
            }}
            className="rounded font-semibold text-red-600 transition hover:text-red-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
          >
            {t("login")}
          </button>
        ) : (
          <Link
            href="/signin"
            className="font-semibold text-red-600 transition hover:text-red-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
          >
            {t("login")}
          </Link>
        )}
      </div>
    </div>
  );

  if (popUp) {
    return <div className="p-6 sm:p-8">{content}</div>;
  }

  return <AuthLayout>{content}</AuthLayout>;
}
