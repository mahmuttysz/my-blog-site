export function defaultModelIdentifier(models = []) {
    return models.find((model) => model.is_default)?.identifier || models[0]?.identifier || '';
}

const selectClass = 'w-full px-3 py-2 rounded-lg border border-site-border bg-site-bg text-slate-100 text-sm focus:border-site-accent outline-none disabled:opacity-50';

export function TextModelField({
    providers = [],
    provider,
    model,
    onProviderChange,
    onModelChange,
    disabled = false,
}) {
    return (
        <CoverProviderField
            providers={providers}
            provider={provider}
            model={model}
            onProviderChange={onProviderChange}
            onModelChange={onModelChange}
            disabled={disabled}
            serviceLabel="Metin servisi"
            modelLabel="Yazı modeli"
            emptyMessage="Metin servisi kapalı. AI Ayarları sayfasından bir servis açın."
        />
    );
}

export default function CoverProviderField({
    providers = [],
    provider,
    model,
    onProviderChange,
    onModelChange,
    disabled = false,
    serviceLabel = 'Görsel servisi',
    modelLabel = 'Görsel modeli',
    emptyMessage = 'Görsel servisi kapalı. AI Ayarları sayfasından bir servis açın.',
}) {
    const current = providers.find((item) => item.slug === provider) || providers[0] || null;
    const models = current?.models || [];

    if (providers.length === 0) {
        return (
            <p className="text-xs text-amber-200">{emptyMessage}</p>
        );
    }

    return (
        <div className="flex flex-wrap gap-3">
            <label className="block min-w-44">
                <span className="block text-xs font-medium text-slate-400 mb-1.5">{serviceLabel}</span>
                <select
                    value={current?.slug || ''}
                    disabled={disabled}
                    onChange={(event) => onProviderChange(event.target.value)}
                    className={selectClass}
                >
                    {providers.map((item) => (
                        <option key={item.slug} value={item.slug}>
                            {item.name}
                        </option>
                    ))}
                </select>
            </label>
            <label className="block min-w-64">
                <span className="block text-xs font-medium text-slate-400 mb-1.5">{modelLabel}</span>
                <select
                    value={model}
                    disabled={disabled || models.length === 0}
                    onChange={(event) => onModelChange(event.target.value)}
                    className={selectClass}
                >
                    {models.map((item) => (
                        <option key={item.identifier} value={item.identifier}>
                            {item.identifier}
                        </option>
                    ))}
                </select>
            </label>
        </div>
    );
}
