import { lazy, Suspense } from 'react'
import { useWords } from '../hooks'
import { Art, Caption, NextProject } from '../components/Primitives'

const VegetarianCards = lazy(
  () => import('@/components/playground/VegetarianCards'),
)

export default function Playground() {
  const w = useWords()
  return (
    <div className="a-playground">
      <header className="a-elsewhere-hero">
        <Art name="construction" eager intensity="quiet" />
        <h1 data-rise>{w('其他尝试', 'Other experiments')}</h1>
        <p data-fade="0.2">{w('做过但没继续往下推的一些小东西。', 'Small things I tried out and later set aside.')}</p>
      </header>
      <section id="veggie" className="a-experiment is-veggie">
        <div className="a-experiment-copy">
          <Caption>Vegetarian-card</Caption>
          <h2>{w('素食菜谱卡片', 'Vegetarian recipe cards')}</h2>
          <p>
            {w(
              '很早之前试着做的素食菜谱卡小原型。留在这里挺好，算是个早期的练手记录。',
              'An early prototype I built around vegetarian recipe cards. Kept it around as a record of my earliest experiments.',
            )}
          </p>
        </div>
        <div className="a-experiment-stage">
          <Suspense
            fallback={
              <p className="a-micro">
                {w('加载卡片中……', 'Loading cards…')}
              </p>
            }
          >
            <VegetarianCards bare />
          </Suspense>
        </div>
      </section>
      <NextProject
        name={w('旧址', 'Former sites')}
        to="/former"
        note={w(
          '这个主页之前的五个版本，都从 git 里找回来留了档。',
          'The five earlier versions of this homepage, restored from git.',
        )}
      />
    </div>
  )
}
