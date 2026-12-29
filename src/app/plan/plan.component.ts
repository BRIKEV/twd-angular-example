import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  signal,
} from '@angular/core';
import { DatePipe, TitleCasePipe } from '@angular/common';
import { AbstractControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { createTodo, isTitleTaken, type Todo } from '../../api/todos';
import { FieldErrorComponent } from './field-error.component';
import { createPlanForm, newChecklistItem, today, toNewTodo } from './plan-form';

const MAX_CHECKLIST_ITEMS = 5;

@Component({
  selector: 'app-plan',
  imports: [DatePipe, FieldErrorComponent, ReactiveFormsModule, RouterLink, TitleCasePipe],
  templateUrl: './plan.component.html',
  styleUrl: './plan.component.css',
})
export class PlanComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly steps = ['Details', 'Schedule', 'Review'];
  protected readonly priorities = ['low', 'medium', 'high'] as const;
  protected readonly maxChecklistItems = MAX_CHECKLIST_ITEMS;
  protected readonly today = today();

  private readonly takenTitles = new Set<string>();
  protected readonly form = createPlanForm(this.takenTitles);
  protected readonly details = this.form.controls.details;
  protected readonly schedule = this.form.controls.schedule;
  protected readonly checklist = this.details.controls.checklist;

  protected readonly step = signal(0);
  protected readonly progress = computed(() => (this.step() / (this.steps.length - 1)) * 100);
  protected readonly isSaving = signal(false);
  protected readonly saveError = signal('');
  protected readonly created = signal<Todo | null>(null);

  protected isInvalid(control: AbstractControl) {
    return control.touched && control.invalid;
  }

  protected addChecklistItem() {
    this.checklist.push(newChecklistItem());
    this.focus(`#checklist-${this.checklist.length - 1}`);
  }

  protected removeChecklistItem(index: number) {
    this.checklist.removeAt(index);
    this.focus('#add-item');
  }

  protected goTo(step: number) {
    this.saveError.set('');
    this.step.set(step);
    this.focus('h2');
  }

  /** The form submits on every step, so Enter also moves forward. */
  protected async next() {
    const group = [this.details, this.schedule][this.step()];
    if (!group) {
      await this.save();
    } else if (group.valid) {
      this.goTo(this.step() + 1);
    } else {
      group.markAllAsTouched();
      this.focus('[aria-invalid="true"]');
    }
  }

  protected planAnother() {
    this.checklist.clear();
    this.form.reset();
    this.created.set(null);
    this.goTo(0);
  }

  private async save() {
    if (this.isSaving()) return;
    this.isSaving.set(true);
    this.saveError.set('');
    try {
      this.created.set(await createTodo(toNewTodo(this.form)));
      this.focus('h2');
    } catch (error) {
      if (isTitleTaken(error)) {
        const { title } = this.details.controls;
        this.takenTitles.add(title.value.trim());
        title.updateValueAndValidity();
        title.markAsTouched();
        this.step.set(0);
        this.focus('#title');
      } else {
        this.saveError.set('The todo could not be created. Your plan is still here: try again.');
      }
    } finally {
      this.isSaving.set(false);
    }
  }

  /** Moves the focus once the new content is on the page. */
  private focus(selector: string) {
    afterNextRender(
      () => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(),
      { injector: this.injector },
    );
  }
}
