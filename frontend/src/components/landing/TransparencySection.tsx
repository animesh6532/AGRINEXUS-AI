import React from 'react';


interface ScopeItem {
  title: string;
  scope: string;
  desc: string;
}

export const TransparencySection: React.FC = () => {
  const limitations: ScopeItem[] = [
    {
      title: 'Fertilizer Formulation',
      scope: 'Western Maharashtra scope',
      desc: 'Recommendations reflect specific regional soil profiles. Always calibrate with local agricultural extension guidelines.'
    },
    {
      title: 'Soil Organic Carbon',
      scope: 'LUCAS European Topsoil scope',
      desc: 'Models output explicit 95% residual confidence bounds. Calibrated against European topsoil spectral samples.'
    },
    {
      title: 'Irrigation Predictor',
      scope: 'ML + persistence benchmark',
      desc: 'ML forecasts are benchmarked side-by-side against naïve persistence baselines to verify genuine predictive lift.'
    },
    {
      title: 'Plant Disease Model',
      scope: 'Controlled benchmark vs field domain',
      desc: '38-class ResNet18 trained on benchmark leaves. Controlled lab accuracy should not be blindly assumed in occluded field conditions.'
    },
    {
      title: 'Pest Intelligence',
      scope: 'Single-insect classification',
      desc: 'MobileNetV3 designed for macro single-insect photos. Does not perform multi-object bounding-box detection.'
    },
    {
      title: 'Yield Forecasting',
      scope: 'Heterogeneous target conventions',
      desc: 'Yield reporting conventions vary across regional databases. Projections include explicit 95% uncertainty ranges.'
    }
  ];

  return (
    <section id="transparency" className="bg-[#102e20] text-white">
      <div className="mx-auto max-w-[1440px] px-[5%] py-16 grid gap-10 md:grid-cols-2">
        <div>
          <h2 className="font-serif text-4xl sm:text-5xl tracking-tight">Model limits</h2>
          <p className="mt-5 max-w-sm text-white/80 leading-7">Results depend on local conditions and the data used to train each model. Check the limitations before acting on a prediction.</p>
        </div>
        <div className="divide-y divide-white/20">
          {limitations.map(item => (
            <details key={item.title} className="py-4">
              <summary className="cursor-pointer font-medium">{item.title}</summary>
              <p className="mt-3 text-sm text-[#d4e768]">{item.scope}</p>
              <p className="mt-2 text-sm leading-6 text-white/80">{item.desc}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
};
