{{/*
Common labels
*/}}
{{- define "platform.labels" -}}
app.kubernetes.io/managed-by: {{ .Release.Service }}
app.kubernetes.io/part-of: urumi-platform
helm.sh/chart: {{ .Chart.Name }}-{{ .Chart.Version }}
{{- end }}

{{/*
Orchestrator selector labels
*/}}
{{- define "orchestrator.selectorLabels" -}}
app.kubernetes.io/name: urumi-orchestrator
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}

{{/*
Dashboard selector labels
*/}}
{{- define "dashboard.selectorLabels" -}}
app.kubernetes.io/name: urumi-dashboard
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}

{{/*
Database selector labels
*/}}
{{- define "platformDb.selectorLabels" -}}
app.kubernetes.io/name: urumi-platform-db
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}

{{/*
Database URL
*/}}
{{- define "platform.databaseUrl" -}}
postgresql://urumi:$(POSTGRES_PASSWORD)@urumi-platform-db:{{ .Values.platformDb.port }}/{{ .Values.platformDb.database }}
{{- end }}
