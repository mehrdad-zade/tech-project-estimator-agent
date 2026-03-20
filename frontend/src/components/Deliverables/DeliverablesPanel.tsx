import { Layers, Tag } from 'lucide-react';
import { Badge, SectionTitle, EmptyState } from '../common/ui';
import { useProjectStore } from '../../store/projectStore';
import type { Deliverable } from '../../types';

function ComplexityBadge({ complexity }: { complexity: Deliverable['complexity'] }) {
  const map = { small: 'small', medium: 'medium', large: 'large' } as const;
  return <Badge label={complexity} variant={map[complexity]} />;
}

const CATEGORY_COLORS: Record<string, string> = {
  Frontend: 'bg-sky-900/40 text-sky-300 border-sky-800/50',
  Backend: 'bg-violet-900/40 text-violet-300 border-violet-800/50',
  Infrastructure: 'bg-orange-900/40 text-orange-300 border-orange-800/50',
  Security: 'bg-red-900/40 text-red-300 border-red-800/50',
  Networking: 'bg-cyan-900/40 text-cyan-300 border-cyan-800/50',
  Auth: 'bg-pink-900/40 text-pink-300 border-pink-800/50',
  Logging: 'bg-amber-900/40 text-amber-300 border-amber-800/50',
  'External Integration': 'bg-lime-900/40 text-lime-300 border-lime-800/50',
};

function CategoryBadge({ category }: { category: string }) {
  const cls = CATEGORY_COLORS[category] ?? 'bg-gray-800 text-gray-300 border-gray-700';
  return (
    <span className={`px-2 py-0.5 rounded text-xs font-medium border ${cls}`}>{category}</span>
  );
}

export function DeliverablesPanel() {
  const { project } = useProjectStore();
  const deliverables = project.deliverables;

  const grouped = deliverables.reduce<Record<string, Deliverable[]>>((acc, d) => {
    const cat = d.category || 'Other';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(d);
    return acc;
  }, {});

  return (
    <div className="flex flex-col h-full p-5 gap-5 overflow-y-auto">
      <SectionTitle
        icon={<Layers size={20} />}
        title="Deliverable Components"
        action={
          deliverables.length > 0 ? (
            <span className="text-sm text-gray-500">{deliverables.length} components</span>
          ) : undefined
        }
      />

      {deliverables.length === 0 ? (
        <EmptyState
          icon={<Layers size={40} />}
          title="No deliverables yet"
          description="The AI will populate this section once it understands the full scope of your project."
        />
      ) : (
        Object.entries(grouped).map(([category, items]) => (
          <div key={category}>
            <div className="flex items-center gap-2 mb-3">
              <Tag size={14} className="text-gray-500" />
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                {category}
              </span>
              <span className="text-xs text-gray-600">({items.length})</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {items.map((d) => (
                <div
                  key={d.id}
                  className="bg-gray-900 border border-gray-800 rounded-xl p-4 hover:border-gray-700 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <h3 className="font-semibold text-gray-200 text-sm leading-snug">{d.name}</h3>
                    <div className="flex gap-1.5 flex-shrink-0">
                      <CategoryBadge category={d.category} />
                      <ComplexityBadge complexity={d.complexity} />
                    </div>
                  </div>
                  <p className="text-xs text-gray-500 leading-relaxed">{d.description}</p>
                </div>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
