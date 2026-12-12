"use client";

import { useEffect, useRef, useState } from "react";
import type { FieldValues, UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { buildPayload, toFormData } from "@/components/form-builder/core/payload";
import { entityIdOf, saveRequestOf } from "@/components/form-builder/core/request";
import useApiMutation from "@/hooks/use-api-mutation";
import { apiErrorText, serverFieldErrors } from "@/lib/helper/helper";
import { reportClientLimit } from "@/lib/subscription/client-limit";

type EntitySubmitOptions = {
    form: UseFormReturn<FieldValues>;
    api?: string;
    mode: "create" | "edit";
    method: "GET" | "POST" | "PUT";
    data?: Record<string, unknown>;
    queryKey: string;
    isFormData: boolean;
    successMessage?: string;
    /** Closes the form: the caller's `onClose`, or the surrounding dialog. */
    onClose: () => void;
    onSuccess?: (response: Record<string, unknown> | undefined, payload: FieldValues) => void;
    onSubmitError?: FormSubmitErrorHandler;
    /** A failed save the caller answers itself (in `onSubmitError`): no error toast for it. */
    ignoreSubmitError?: (error: unknown) => boolean;
    preparePayload?: (values: FieldValues) => Promise<FieldValues | false> | FieldValues | false;
    transformPayload?: (values: FieldValues) => FieldValues;
    extraPayload?: Record<string, unknown>;
    preventDuplicateSubmit: boolean;
    resetOnSuccess: boolean;
    skipInvalidate: boolean;
    submitHoldMs?: number;
    /** A check against live data, after Zod passed. Returns messages by field name to stop the save. */
    validate?: FormValidate;
    /** Saves the form itself, in place of the request to `api`. */
    customSave?: FormCustomSave;
};

/**
 * Called when a save failed, with the error and the payload that was sent. `retry.resubmit`
 * sends that payload again through the same save (same request, success handling and error
 * handling), with the given fields added: for a refusal the user can answer, e.g. "this phone
 * number is another client's; link the two?".
 */
export type FormSubmitErrorHandler = (
    error: unknown,
    payload: FieldValues,
    retry: { resubmit: (extraPayload?: Record<string, unknown>) => void },
) => void;

/**
 * Runs after Zod validation and before anything is sent. Return an object of
 * `{ fieldName: message }` to stop the save and show the messages under those fields;
 * return nothing to go on. Use it for checks Zod cannot do, e.g. against a balance.
 */
export type FormValidate = (
    values: FieldValues,
) => Promise<Record<string, string> | void> | Record<string, string> | void;

/**
 * Saves the form in place of the builder's own request. It gets the finished payload
 * and the raw form values. What it returns is passed to `onSuccess`; if it throws,
 * the form stays open, the error is toasted and `onSubmitError` runs.
 */
export type FormCustomSave = (payload: FieldValues, values: FieldValues) => Promise<unknown> | unknown;

/**
 * Keeps the submit button busy for at least `holdMs` after a submit starts, then closes
 * the form. With no `holdMs` the form closes at once.
 */
function useSubmitHold(holdMs: number | undefined, onClose: () => void) {
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;
    const startedAtRef = useRef(0);
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const mountedRef = useRef(true);
    const [holding, setHolding] = useState(false);

    const clearTimer = () => {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
    };

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
            clearTimer();
        };
    }, []);

    /** Call when the request is sent. */
    const start = () => {
        if (holdMs && holdMs > 0) {
            startedAtRef.current = Date.now();
            setHolding(true);
        }
    };

    /** Stop holding without closing (the save failed, or the user cancelled). */
    const cancel = () => {
        clearTimer();
        setHolding(false);
    };

    /** Close the form once the hold time has passed. */
    const closeWhenDone = () => {
        const remaining = Math.max(0, (holdMs ?? 0) - (Date.now() - startedAtRef.current));
        const finish = () => {
            if (!mountedRef.current) return;
            setHolding(false);
            onCloseRef.current();
        };

        if (remaining === 0) {
            finish();
            return;
        }
        timerRef.current = setTimeout(() => {
            timerRef.current = null;
            finish();
        }, remaining);
    };

    return { holding, start, cancel, closeWhenDone };
}

/**
 * Saves the form: builds the payload, sends the request, and handles the answer.
 *
 * On success: reset the form, toast, call `onSuccess`, then close.
 * On failure: keep the values, show server messages under their fields, call `onSubmitError`.
 */
export function useEntitySubmit({
    form,
    api,
    mode,
    method,
    data,
    queryKey,
    isFormData,
    successMessage,
    onClose,
    onSuccess,
    onSubmitError,
    ignoreSubmitError,
    preparePayload,
    transformPayload,
    extraPayload,
    preventDuplicateSubmit,
    resetOnSuccess,
    skipInvalidate,
    submitHoldMs,
    validate,
    customSave,
}: EntitySubmitOptions) {
    const { t } = useTranslation();
    const [customSaving, setCustomSaving] = useState(false);
    const { reset, setError } = form;
    const lastPayloadRef = useRef<FieldValues>({});
    const submittingRef = useRef(false);
    // True from the moment a save is sent until its answer: `resubmit` is called later, from a
    // callback that may hold an older render's state, so it reads this and not `isPending`.
    const inFlightRef = useRef(false);
    const hold = useSubmitHold(submitHoldMs, onClose);

    const request = saveRequestOf({ api, mode, method, entityId: entityIdOf(data) });

    const { mutate: sendRequest, isPending } = useApiMutation<
        { data?: Record<string, unknown>; message?: string },
        FieldValues | FormData
    >({
        url: request.url,
        method: request.method,
        invalidateKeys: skipInvalidate ? undefined : queryKey,
        successMessage,
        onSuccess: (responseData) => {
            if (!successMessage && responseData?.message) {
                toast.success(t(String(responseData.message)));
            }
            handleSaved(responseData as Record<string, unknown> | undefined);
        },
        onError: (error) => handleSaveFailed(error),
        ignoreError: ignoreSubmitError,
    });

    /** The save went through: reset, tell the caller, close. */
    function handleSaved(response: Record<string, unknown> | undefined) {
        submittingRef.current = false;
        inFlightRef.current = false;
        if (resetOnSuccess) reset();
        onSuccess?.(response, lastPayloadRef.current);
        hold.closeWhenDone();
    }

    /**
     * The save failed: keep the values and show the server's messages.
     *
     * 422 field errors (Laravel `errors`) show under the field, next to the toast.
     * Laravel names a nested value the way the form does (`items.0.qty`), so the
     * message lands under the right row. A name with no field on screen shows nowhere
     * but the toast, and is cleared by the next validation.
     */
    function handleSaveFailed(error: unknown) {
        submittingRef.current = false;
        inFlightRef.current = false;
        hold.cancel();
        Object.entries(serverFieldErrors(error)).forEach(([field, message]) => {
            setError(field, { type: "server", message });
        });
        onSubmitError?.(error, lastPayloadRef.current, { resubmit });
    }

    /** Sends a finished payload: through the caller's own save, or the request to `api`. */
    async function send(payload: FieldValues, formValues: FieldValues) {
        lastPayloadRef.current = payload;
        inFlightRef.current = true;
        hold.start();
        if (customSave) {
            await saveWithCustomHandler(payload, formValues);
            return;
        }
        sendRequest(isFormData ? toFormData(payload) : payload);
    }

    /** The last payload again, with more fields: the answer to a refusal the user resolved. */
    function resubmit(extraFields: Record<string, unknown> = {}) {
        if ((!api && !customSave) || inFlightRef.current) return;
        if (preventDuplicateSubmit) submittingRef.current = true;
        void send({ ...lastPayloadRef.current, ...extraFields }, form.getValues());
    }

    /** Saves through the caller's own function in place of the request to `api`. */
    async function saveWithCustomHandler(payload: FieldValues, formValues: FieldValues) {
        if (!customSave) return;
        setCustomSaving(true);
        try {
            const response = await customSave(payload, formValues);
            if (successMessage) toast.success(t(successMessage));
            handleSaved(response as Record<string, unknown> | undefined);
        } catch (error) {
            if (!ignoreSubmitError?.(error) && !reportClientLimit(error)) toast.error(apiErrorText(error, t));
            handleSaveFailed(error);
        } finally {
            setCustomSaving(false);
        }
    }

    /** Runs after Zod validation passed. */
    const onSubmit = async (formValues: FieldValues) => {
        const alreadySaving = submittingRef.current || isPending || customSaving || hold.holding;
        // A form with neither an `api` nor its own save has nowhere to send to.
        if ((!api && !customSave) || (preventDuplicateSubmit && alreadySaving)) return;
        if (preventDuplicateSubmit) submittingRef.current = true;
        try {
            const fieldErrors = validate ? await validate(formValues) : undefined;
            if (fieldErrors && Object.keys(fieldErrors).length > 0) {
                Object.entries(fieldErrors).forEach(([field, message]) => {
                    setError(field, { type: "validate", message });
                });
                submittingRef.current = false;
                return;
            }

            const prepared = preparePayload ? await preparePayload(formValues) : formValues;
            if (prepared === false) {
                submittingRef.current = false;
                return;
            }
            const payload = buildPayload(prepared, { transformPayload, extraPayload });

            await send(payload, formValues);
        } catch (error) {
            submittingRef.current = false;
            throw error;
        }
    };

    return {
        onSubmit,
        /** True while the request is in flight or the submit hold is running. */
        isSaving: isPending || customSaving || hold.holding,
        cancelHold: hold.cancel,
    };
}
