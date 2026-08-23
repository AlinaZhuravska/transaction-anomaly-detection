import { Component, input } from '@angular/core';
import { CompanyAnomalyReviewDto } from './company-anomaly.models';

@Component({
  selector: 'app-company-alert-window',
  styleUrl: './company-alert-window.scss',
  templateUrl: './company-alert-window.html',
})
export class CompanyAlertWindow {
  readonly review = input.required<CompanyAnomalyReviewDto>();
}
