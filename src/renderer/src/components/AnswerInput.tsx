import type { Question, Response } from '@shared/schema'
import { EnhancedMatchingInput, HotspotInput } from './ChartInputs'
import { DropdownInput } from './DropdownInput'
import { Exhibit } from './Exhibit'
import { MatchingInput } from './MatchingInput'
import { OptionList } from './OptionList'

interface Props {
  question: Question
  /** Ordre d'affichage des options (QCM). */
  order?: string[]
  response?: Response
  struck?: string[]
  onChange?: (r: Response | undefined) => void
  onToggleStrike?: (optionId: string) => void
  reveal?: boolean
}

/** Zone de réponse adaptée au type de question (avec la pièce jointe quand elle fait partie de la réponse). */
export function AnswerInput({ question: q, order, response, struck, onChange, onToggleStrike, reveal }: Props) {
  switch (q.interaction) {
    case 'single':
    case 'multiple':
      return (
        <>
          {q.chart && <Exhibit data={q.chart} />}
          <OptionList
            question={q}
            order={order ?? q.options.map((o) => o.id)}
            response={response}
            struck={struck}
            onChange={onChange}
            onToggleStrike={onToggleStrike}
            reveal={reveal}
          />
        </>
      )
    case 'dropdown':
      return (
        <>
          {q.chart && <Exhibit data={q.chart} />}
          <DropdownInput question={q} response={response} onChange={onChange} reveal={reveal} />
        </>
      )
    case 'matching':
      return (
        <>
          {q.chart && <Exhibit data={q.chart} />}
          <MatchingInput question={q} response={response} onChange={onChange} reveal={reveal} />
        </>
      )
    case 'hotspot':
      return <HotspotInput question={q} response={response} onChange={onChange} reveal={reveal} />
    case 'enhanced_matching':
      return <EnhancedMatchingInput question={q} response={response} onChange={onChange} reveal={reveal} />
  }
}
