import { inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  NonNullableFormBuilder,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import type { NewTodo, Priority } from '../../api/todos';

/** Today as `yyyy-mm-dd` in the time zone of the user, like a date input. */
export const today = () => {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

const notBlank = (control: AbstractControl<string>): ValidationErrors | null =>
  control.value.trim() ? null : { required: true };

const notInThePast = (control: AbstractControl<string>): ValidationErrors | null =>
  control.value && control.value < today() ? { past: true } : null;

const notIn =
  (titles: ReadonlySet<string>) =>
  (control: AbstractControl<string>): ValidationErrors | null =>
    titles.has(control.value.trim()) ? { taken: true } : null;

/**
 * One group per step, so each step can be validated on its own.
 *
 * `takenTitles` holds the titles the API has refused. They are checked by a
 * validator because `setErrors()` would not last: `formControlName` validates
 * the control again when its step is rendered.
 */
export const createPlanForm = (takenTitles: ReadonlySet<string>) => {
  const fb = inject(NonNullableFormBuilder);

  const form = fb.group({
    details: fb.group({
      title: ['', [notBlank, Validators.maxLength(60), notIn(takenTitles)]],
      description: ['', notBlank],
      checklist: fb.array<FormControl<string>>([]),
    }),
    schedule: fb.group({
      date: ['', [Validators.required, notInThePast]],
      priority: fb.control<Priority>('medium'),
      remind: false,
      // Disabled controls are not validated: the email only counts with a reminder
      email: [{ value: '', disabled: true }, [Validators.required, Validators.email]],
    }),
  });

  const { remind, email } = form.controls.schedule.controls;
  remind.valueChanges
    .pipe(takeUntilDestroyed())
    .subscribe((on) => (on ? email.enable() : email.disable()));

  return form;
};

export type PlanForm = ReturnType<typeof createPlanForm>;

export const newChecklistItem = () => new FormControl('', { nonNullable: true, validators: notBlank });

export const toNewTodo = (form: PlanForm): NewTodo => {
  const { details, schedule } = form.getRawValue();
  return {
    title: details.title.trim(),
    description: details.description.trim(),
    date: schedule.date,
    priority: schedule.priority,
    checklist: details.checklist.map((item) => item.trim()),
    ...(schedule.remind && { reminderEmail: schedule.email }),
  };
};
