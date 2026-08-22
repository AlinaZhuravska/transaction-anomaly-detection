import { Component, input, output } from '@angular/core';
import { CompanyAnomalyReviewDto } from './company-anomaly.models';

@Component({
  selector: 'app-company-monthly-anomalies',
  styleUrl: './company-monthly-anomalies.scss',
  templateUrl: './company-monthly-anomalies.html',
})
export class CompanyMonthlyAnomalies {
  readonly review = input.required<CompanyAnomalyReviewDto>();
  readonly openAlerts = output<void>();
}
