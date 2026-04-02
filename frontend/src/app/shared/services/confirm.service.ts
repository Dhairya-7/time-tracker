import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  type?: 'danger' | 'warning' | 'info';
}

export interface ConfirmState extends ConfirmOptions {
  visible: boolean;
  resolve: ((value: boolean) => void) | null;
}

@Injectable({ providedIn: 'root' })
export class ConfirmService {
  private readonly stateSubject = new BehaviorSubject<ConfirmState>({
    visible: false,
    message: '',
    resolve: null,
  });

  readonly state$ = this.stateSubject.asObservable();

  confirm(options: ConfirmOptions): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      this.stateSubject.next({
        visible: true,
        title: options.title ?? 'Confirm',
        message: options.message,
        confirmText: options.confirmText ?? 'Confirm',
        cancelText: options.cancelText ?? 'Cancel',
        type: options.type ?? 'info',
        resolve,
      });
    });
  }

  respond(result: boolean): void {
    const current = this.stateSubject.value;
    if (current.resolve) {
      current.resolve(result);
    }
    this.stateSubject.next({ visible: false, message: '', resolve: null });
  }
}
