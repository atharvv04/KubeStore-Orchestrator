{{/*
Store labels
*/}}
{{- define "store.labels" -}}
app.kubernetes.io/managed-by: {{ .Release.Service }}
app.kubernetes.io/part-of: urumi-store
urumi.ai/store-id: {{ .Values.storeId }}
urumi.ai/store-name: {{ .Values.storeName }}
{{- end }}

{{/*
WordPress selector labels
*/}}
{{- define "wordpress.selectorLabels" -}}
app.kubernetes.io/name: wordpress
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}

{{/*
MariaDB selector labels
*/}}
{{- define "mariadb.selectorLabels" -}}
app.kubernetes.io/name: mariadb
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}

{{/*
Full store hostname
*/}}
{{- define "store.hostname" -}}
{{ .Release.Name }}.{{ .Values.baseDomain }}
{{- end }}
