import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface Toast {
  id: number;
  message: string;
  type: ToastType;
  duration: number;
  removing?: boolean;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private counter = 0;
  private readonly toastsSubject = new BehaviorSubject<Toast[]>([]);
  readonly toasts$ = this.toastsSubject.asObservable();

  show(message: string, type: ToastType = 'info', duration = 5000): void {
    const toast: Toast = {
      id: ++this.counter,
      message,
      type,
      duration,
    };
    this.toastsSubject.next([...this.toastsSubject.value, toast]);

    if (duration > 0) {
      setTimeout(() => this.dismiss(toast.id), duration);
    }
  }

  success(message: string, duration = 5000): void {
    this.show(message, 'success', duration);
  }

  error(message: string, duration = 7000): void {
    this.show(message, 'error', duration);
  }

  info(message: string, duration = 5000): void {
    this.show(message, 'info', duration);
  }

  warning(message: string, duration = 6000): void {
    this.show(message, 'warning', duration);
  }

  dismiss(id: number): void {
    const toasts = this.toastsSubject.value.map((t) =>
      t.id === id ? { ...t, removing: true } : t
    );
    this.toastsSubject.next(toasts);
    // Remove from DOM after slide-out animation
    setTimeout(() => {
      this.toastsSubject.next(
        this.toastsSubject.value.filter((t) => t.id !== id)
      );
    }, 300);
  }
}
