import { deepCompareConfig } from "@core/utils/deepCompareConfig.ts";
import { useEffect, useRef } from "react";
import type {
  DefaultValues,
  FieldValues,
  UseFormReturn,
} from "react-hook-form";

/**
 * Takes `defaultValues` as the form's saved values whenever they change.
 *
 * `useForm` reads `defaultValues` only once, when it mounts, but the device's
 * config can arrive or change later (a late load, a reload after a save).
 * Without this the form stays dirty against the config it mounted with, and
 * Reset brings back that stale config instead of the device's.
 *
 * Call it after `useForm` so it runs after the form takes new `values`.
 */
export function useRebaseFormDefaults<T extends FieldValues>(
  methods: UseFormReturn<T, T, T>,
  defaultValues: DefaultValues<T> | undefined,
): void {
  const mountedDefaults = useRef(defaultValues);

  useEffect(() => {
    if (
      defaultValues === undefined ||
      deepCompareConfig(defaultValues, mountedDefaults.current)
    ) {
      return;
    }
    mountedDefaults.current = defaultValues;
    // Keeps the values shown, so edits in progress stay dirty against the
    // new saved values.
    methods.reset(defaultValues as T, {
      keepValues: true,
      keepDefaultValues: false,
      keepFieldsRef: true,
      keepErrors: true,
      keepTouched: true,
      keepIsValid: true,
    });
  }, [methods, defaultValues]);
}
