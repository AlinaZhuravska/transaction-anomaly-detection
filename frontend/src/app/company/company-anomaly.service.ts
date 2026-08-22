import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { CompanyAnomalyReviewDto } from './company-anomaly.models';

@Injectable({ providedIn: 'root' })
export class CompanyAnomalyService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/company-api/api';

  getDefaultReview(): Observable<CompanyAnomalyReviewDto> {
    return this.http.get<CompanyAnomalyReviewDto>(`${this.baseUrl}/anomalies/default`);
  }

  analyzeCsv(file: File): Observable<CompanyAnomalyReviewDto> {
    const body = new FormData();
    body.append('file', file);
    return this.http.post<CompanyAnomalyReviewDto>(`${this.baseUrl}/anomalies/upload`, body);
  }
}
