import { CommonModule, PercentPipe } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription, switchMap, takeWhile, timer } from 'rxjs';
import { AdminService, RiskPrediction } from '../../core/services/admin.service';

@Component({
  selector: 'app-risk-lab',
  standalone: true,
  imports: [CommonModule, FormsModule, PercentPipe],
  template: `
    <div class="page-view risk-lab">
      <div class="page-heading"><div><p class="eyebrow">ADMINISTRATOR · RESEARCH LAB</p><h1>Credit risk <em>research lab</em></h1><p>Transparent academic modelling from the UCI Default of Credit Card Clients dataset.</p></div></div>
      <div class="research-warning" role="note"><b>Academic demonstration only</b><p>This historical Taiwan dataset is not an actual Indian lending model and must not make TradeTrust eligibility decisions.</p></div>
      <p *ngIf="error" class="form-error" role="alert">{{ error }}</p>
      <section class="lab-grid">
        <article class="lab-card"><div class="panel-heading"><div><p class="eyebrow">DATASET</p><h2>Dataset overview</h2></div></div>
          <ng-container *ngIf="dataset"><dl><div><dt>Records</dt><dd>{{ dataset['recordCount'] }}</dd></div><div><dt>Features</dt><dd>{{ dataset['featureCount'] }}</dd></div><div><dt>Duplicates</dt><dd>{{ dataset['duplicateRecordCount'] }}</dd></div></dl>          <p><b>Source:</b> <a href="https://archive.ics.uci.edu/dataset/350/default%2Bof%2Bcredit%2Bcard%2Bclients" target="_blank" rel="noopener noreferrer">UCI Default of Credit Card Clients</a> · CC BY 4.0</p><p><b>Excluded:</b> ID, sex, age, education and marital status</p><p><b>Observed target distribution:</b> non-default {{ classCount(0) }} · default {{ classCount(1) }}</p></ng-container>
          <div *ngIf="datasetLoading">Loading dataset…</div><div *ngIf="!datasetLoading && !dataset" class="empty-state"><p>Dataset not available. Place the official XLS at <code>server/data/raw/default_of_credit_card_clients.xls</code>.</p></div>
        </article>
        <article class="lab-card"><div class="panel-heading"><div><p class="eyebrow">TRAINING</p><h2>Logistic regression</h2></div></div>
          <p>Model status: <b>{{ training ? 'running' : modelInfo?.trainingStatus || 'idle' }}</b></p><p *ngIf="modelInfo && modelInfo.modelVersion">{{ modelInfo.modelVersion }} · {{ modelInfo.trainingTimestamp | date:'medium' }}</p>
          <button class="button button-green" type="button" [disabled]="training || modelInfo?.trainingStatus === 'running'" (click)="train()">{{ training ? 'Training…' : 'Train model' }}</button>
        </article>
      </section>
      <section class="lab-grid" *ngIf="metrics">
        <article class="lab-card metrics-card"><div class="panel-heading"><div><p class="eyebrow">MODEL PERFORMANCE</p><h2>Evaluation</h2></div></div>
          <div class="metric-row"><span>ROC-AUC <b>{{ metric('rocAuc') | number:'1.3-3' }}</b></span><span>PR-AUC <b>{{ metric('prAuc') | number:'1.3-3' }}</b></span><span>Accuracy <b>{{ metric('accuracy') | percent:'1.1-1' }}</b></span><span>Precision <b>{{ metric('precision') | percent:'1.1-1' }}</b></span><span>Recall <b>{{ metric('recall') | percent:'1.1-1' }}</b></span><span>F1 <b>{{ metric('f1') | percent:'1.1-1' }}</b></span></div>
          <p><b>Selected threshold:</b> {{ threshold | number:'1.2-2' }}</p><p><b>Confusion matrix:</b> TN {{ metricValue('tn') }} · FP {{ metricValue('fp') }} · FN {{ metricValue('fn') }} · TP {{ metricValue('tp') }}</p>
          <p *ngIf="baselineAccuracy() !== null"><b>Majority-class baseline accuracy:</b> {{ baselineAccuracy() | percent:'1.1-1' }}</p>
        </article>
      </section>
      <p *ngIf="!metrics && !training" class="inline-empty">No saved model evaluation yet. Train the model with the local UCI workbook to generate metrics.</p>
      <p *ngIf="trainingError" class="form-error" role="alert">Training failed: {{ trainingError }}</p>
      <section class="lab-card playground"><div class="panel-heading"><div><p class="eyebrow">PREDICTION</p><h2>Prediction playground</h2></div></div>
        <p>These examples are anonymized financial-feature rows loaded from the local UCI dataset. Labels are not risk categories; the model generates the estimate.</p>
        <div class="profiles"><button *ngFor="let sample of samples" type="button" (click)="selectSample(sample)">{{ sample.label }}</button><span *ngIf="samplesLoading">Loading real dataset records…</span></div>
        <form (submit)="predict($event)" *ngIf="featureSchema.length"><div class="feature-grid"><label *ngFor="let feature of featureSchema">{{ feature }}<input type="number" [(ngModel)]="values[feature]" [name]="feature" required /></label></div><button class="button button-dark" type="submit" [disabled]="predicting">{{ predicting ? 'Predicting…' : 'Run prediction' }}</button></form>
        <div *ngIf="prediction" class="prediction-result"><b>{{ prediction.riskCategory | titlecase }} estimated risk</b><p>Default probability: {{ probabilityPercent() }}</p><p>Model: {{ prediction.modelVersion }}</p><ul><li *ngFor="let item of contributionList()"><code>{{ item.feature }}</code> · contribution {{ item.contribution >= 0 ? '+' : '' }}{{ item.contribution | number:'1.3-3' }} ({{ item.contribution >= 0 ? 'increases' : 'decreases' }} risk)</li></ul></div>
      </section>
    </div>
  `,
  styles:[`.research-warning{padding:16px;border:1px solid #e3bd74;border-radius:14px;background:#fff8e8}.lab-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin-top:16px}.lab-card{border:1px solid var(--line);border-radius:16px;padding:18px}.lab-card dl{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.lab-card dl div{padding:10px;background:var(--surface)}.lab-card dt{font-size:.75rem;color:var(--muted)}.lab-card dd{font-size:1.25rem;font-weight:800}.metric-row{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}.metric-row span{padding:10px;border:1px solid var(--line);border-radius:10px}.metric-row b{display:block;font-size:1.1rem}.playground{margin-top:16px}.profiles,.feature-grid{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}.feature-grid label{display:grid;gap:4px;width:160px}.feature-grid input{height:38px}.prediction-result{margin-top:14px;padding:14px;border-radius:12px;background:var(--mint)}@media(max-width:760px){.lab-grid{grid-template-columns:1fr}.metric-row{grid-template-columns:repeat(2,1fr)}.feature-grid label{width:100%}}`]
})
export class RiskLabComponent implements OnInit, OnDestroy {
  dataset: Record<string, unknown>|null = null; datasetLoading=true; metrics: Record<string, unknown>|null=null; threshold=0.5;
  modelInfo: {modelVersion:string|null;trainingTimestamp:string|null;featureSchema:string[];threshold:number|null;trainingStatus:string}|null=null;
  featureSchema:string[]=[]; values:Record<string,number>={}; samples:Array<{id:string;label:string;values:Record<string,number>}>=[]; samplesLoading=true; prediction:RiskPrediction|null=null; training=false; predicting=false; error=''; trainingError=''; private poll?:Subscription;
  constructor(private readonly admin:AdminService) {}
  ngOnInit(){ this.load(); }
  ngOnDestroy(){ this.poll?.unsubscribe(); }
  load(){ this.admin.riskDataset().subscribe({next:r=>{this.dataset=r.dataset;this.datasetLoading=false},error:e=>{this.error=e?.error?.message||'Dataset overview unavailable';this.datasetLoading=false}}); this.admin.riskSamples().subscribe({next:r=>{this.samples=r.samples;this.featureSchema=r.featureSchema;this.samplesLoading=false;if(this.samples.length)this.selectSample(this.samples[0])},error:e=>{this.samplesLoading=false;this.error=e?.error?.message||'Real dataset samples could not be loaded'}}); this.admin.riskModelInfo().subscribe({next:r=>{this.modelInfo=r.modelInfo;this.featureSchema=r.modelInfo.featureSchema||this.featureSchema},error:e=>this.error=e?.error?.message||'Model information is unavailable'}); this.admin.riskMetrics().subscribe({next:r=>{this.metrics=r.metrics||null;this.threshold=r.threshold||0.5},error:e=>{this.metrics=null;if(e.status!==404)this.error=e?.error?.message||'Model evaluation is unavailable'}}); }
  train(){this.training=true;this.trainingError='';this.error='';this.admin.trainRiskModel().subscribe({next:()=>{this.poll=timer(0,1500).pipe(switchMap(()=>this.admin.riskTrainingStatus()),takeWhile(r=>String(r.trainingStatus['status']||'')==='running',true)).subscribe({next:r=>{const status=String(r.trainingStatus['status']||'');if(status!=='running'){this.training=false;if(status==='failed')this.trainingError=String(r.trainingStatus['error']||'Training process failed without an error message');else this.load();}},error:e=>{this.training=false;this.trainingError=e?.error?.message||'Could not read the training status'}})},error:e=>{this.training=false;this.trainingError=e?.error?.message||'Could not start training'}})}
  predict(event:SubmitEvent){ event.preventDefault(); this.predicting=true; this.error=''; this.admin.riskPredict(this.values).subscribe({next:r=>{this.prediction=r.prediction;this.predicting=false},error:e=>{this.error=e?.error?.message||'Prediction failed';this.predicting=false}}); }
  probabilityPercent():string { return `${((Number(this.prediction?.probability)||0)*100).toFixed(1)}%`; }
  selectSample(sample:{id:string;label:string;values:Record<string,number>}):void { this.values={...sample.values};this.prediction=null; }
  classCount(target:0|1):number { const distribution=this.dataset?.['classDistribution'] as Record<string,number>|undefined;return Number(distribution?.[String(target)]||0); }
  metric(name:string){return Number(this.metrics?.[name]||0)}metricValue(name:string){return Number(this.metrics?.[name]||0)}
  baselineAccuracy():number|null {const baseline=this.metrics?.['majorityClassBaseline'] as Record<string,unknown>|undefined;const accuracy=Number(baseline?.['accuracy']);return Number.isFinite(accuracy)?accuracy:null}
  contributionList():RiskPrediction['contributions'] { return this.prediction?.contributions || []; }
}
