import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CompanyAnomalyReviewDto,
  MlHealthDto,
  MlPredictionRequestDto,
  MlPredictionResponseDto,
} from './company-anomaly.models';

@Injectable({ providedIn: 'root' })
export class CompanyAnomalyService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/company-api/api';
  private readonly mlUrl = '/ml-api';

  getDefaultReview(): Observable<CompanyAnomalyReviewDto> {
    return this.http.get<CompanyAnomalyReviewDto>(`${this.baseUrl}/anomalies/default`);
  }

  analyzeCsv(file: File): Observable<CompanyAnomalyReviewDto> {
    const body = new FormData();
    body.append('file', file);
    return this.http.post<CompanyAnomalyReviewDto>(`${this.baseUrl}/anomalies/upload`, body);
  }

  getMlHealth(): Observable<MlHealthDto> {
    return this.http.get<MlHealthDto>(`${this.mlUrl}/health`);
  }

  predictTransaction(request: MlPredictionRequestDto): Observable<MlPredictionResponseDto> {
    return this.http.post<MlPredictionResponseDto>(`${this.mlUrl}/predict`, request);
  }
}
