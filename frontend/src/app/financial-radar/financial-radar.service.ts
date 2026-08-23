import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { DashboardResponse, ScenarioRequest, ScenarioResponse } from './financial-radar.models';

@Injectable({ providedIn: 'root' })
export class FinancialRadarService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = '/ml-api/api/v1';

  loadAnalysis(currentBalance?: number) {
    return this.http.post<DashboardResponse>(`${this.apiUrl}/analysis`, {
      horizon_days: 90,
      account_scope: 'all',
      ...(currentBalance === undefined ? {} : { current_balance: currentBalance }),
    });
  }

  runScenario(request: ScenarioRequest) {
    return this.http.post<ScenarioResponse>(`${this.apiUrl}/scenarios/simulate`, request);
  }
}
