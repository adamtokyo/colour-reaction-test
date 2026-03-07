import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

const resources = {
  en: {
    translation: {
      intro: {
        title: "Fluent?",
        description: "Quick! Pick the right color as fast as you can. It's harder than it looks! ⚡️",
        start: "Press <1>1</1> to start",
        ready: "Ready when you are"
      },
      test: {
        progress: "Progress",
        timer: "Live Timer",
        instruction: "Pick the color of the word: <1>{{color}}</1>",
        select: "SELECT",
        footer: "The Stroop Challenge",
        match: "Match",
        mismatch: "Mismatch",
        unrelated: "Unrelated"
      },
      results: {
        title: "The Verdict",
        sharedTitle: "Someone's Results",
        description: "Let's see how fast your brain is! 🧠",
        sharedDescription: "Check out how they handled the challenge!",
        jpLabel: "Japanese",
        enLabel: "English",
        fluent: "FLUENT",
        learner: "LEARNER",
        table: {
          lang: "Language",
          condition: "Condition",
          accuracy: "Accuracy",
          speed: "Speed"
        },
        restart: "Restart Test",
        takeTest: "Take the Test Yourself",
        share: "Flex your results",
        copyAlert: "Link copied! Go share it! 🚀",
        shareText: "Just took the Fluency Test! 🧠 Results - Japanese: {{jpStatus}}, English: {{enStatus}}. Can you beat my speed?",
        myResults: "My Fluency Results",
        someoneResults: "Someone's Fluency Results",
        stroopCTA: "Want to know how this works? Read about the Stroop Effect on Wikipedia.",
        stroopUrl: "https://en.wikipedia.org/wiki/Stroop_effect"
      },
      meta: {
        title: "Fluent? | The Stroop Challenge",
        description: "Test your brain's reaction time with the Stroop effect challenge! Are you truly fluent?"
      }
    }
  },
  ja: {
    translation: {
      intro: {
        title: "Fluent? - 多言語脳テスト",
        description: "急いで！できるだけ早く正しい色を選んでください。意外と難しいですよ！⚡️",
        start: "<1>1</1> を押してスタート",
        ready: "準備はいいですか？"
      },
      test: {
        progress: "進行状況",
        timer: "タイマー",
        instruction: "この単語の「色」を選んでください: <1>{{color}}</1>",
        select: "選択",
        footer: "ストループ・チャレンジ",
        match: "一致",
        mismatch: "不一致",
        unrelated: "無関係"
      },
      results: {
        title: "判定結果",
        sharedTitle: "誰かの結果",
        description: "あなたの脳の回転速度を見てみましょう！🧠",
        sharedDescription: "彼らがこのチャレンジをどうこなしたかチェック！",
        jpLabel: "日本語",
        enLabel: "英語",
        fluent: "流暢",
        learner: "学習中",
        table: {
          lang: "言語",
          condition: "条件",
          accuracy: "正確さ",
          speed: "速度"
        },
        restart: "もう一度テストする",
        takeTest: "自分でテストを受けてみる",
        share: "結果をシェアする",
        copyAlert: "リンクをコピーしました！シェアしましょう！🚀",
        shareText: "多言語脳テストを受けました！🧠 結果 - 日本語: {{jpStatus}}、英語: {{enStatus}}。私のスピードを超えられるかな？",
        myResults: "私の多言語脳テスト結果",
        someoneResults: "誰かの多言語脳テスト結果",
        stroopCTA: "このテストの仕組みを知りたいですか？ Wikipediaでストループ効果について読む。",
        stroopUrl: "https://ja.wikipedia.org/wiki/%E3%82%B9%E3%83%88%E3%83%AB%E3%83%BC%E3%83%97%E5%8A%B9%E6%9E%9C"
      },
      meta: {
        title: "Fluent? | ストループ・チャレンジ",
        description: "ストループ効果チャレンジで脳の反応速度をテスト！あなたは本当に流暢ですか？"
      }
    }
  }
};

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false
    }
  });

export default i18n;
