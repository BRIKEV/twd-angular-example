import { Component, input } from '@angular/core';
import { AbstractControl } from '@angular/forms';

const MESSAGES: Record<string, string> = {
  required: 'This field is required.',
  maxlength: 'Use 60 characters or fewer.',
  email: 'Enter a valid email address.',
  past: 'Choose today or a later date.',
  taken: 'You already have a todo with this title.',
};

@Component({
  selector: 'app-field-error',
  template: `
    @if (message; as text) {
      <p class="text-danger mt-1.5 text-sm">{{ text }}</p>
    }
  `,
})
export class FieldErrorComponent {
  readonly control = input.required<AbstractControl>();

  protected get message() {
    const { errors, touched } = this.control();
    const [error] = Object.keys(errors ?? {});
    return touched && error ? MESSAGES[error] : '';
  }
}
