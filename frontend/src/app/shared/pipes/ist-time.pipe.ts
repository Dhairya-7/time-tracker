import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'istTime', standalone: true })
export class IstTimePipe implements PipeTransform {
  private static readonly IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

  transform(value: string | null | undefined, format: 'time' | 'datetime' | 'date' = 'time'): string {
    if (!value) return '--';
    const utcDate = new Date(value);
    const ist = new Date(utcDate.getTime() + IstTimePipe.IST_OFFSET_MS);

    const time = `${this.pad(ist.getUTCHours())}:${this.pad(ist.getUTCMinutes())}:${this.pad(ist.getUTCSeconds())}`;
    const date = `${this.pad(ist.getUTCDate())}/${this.pad(ist.getUTCMonth() + 1)}/${ist.getUTCFullYear()}`;

    switch (format) {
      case 'date':
        return date;
      case 'datetime':
        return `${date} ${time}`;
      default:
        return time;
    }
  }

  private pad(n: number): string {
    return n.toString().padStart(2, '0');
  }
}
