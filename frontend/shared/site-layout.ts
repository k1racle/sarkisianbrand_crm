import type { SiteContent } from './site-content';
import { defaultSiteContent, safeSiteContentUrl } from './site-content';

export interface SiteMediaMeta {
  alt: string;
  focusX: number;
  focusY: number;
}

export interface SiteBlockOverride {
  text?: Record<string, string>;
  images?: Record<string, string>;
  mediaMeta?: Record<string, Partial<SiteMediaMeta>>;
}

export interface SiteLayoutOverride {
  order?: string[];
  hidden?: string[];
  blocks?: Record<string, SiteBlockOverride>;
}

export type SiteLayouts = Record<string, SiteLayoutOverride>;
type Fields = Record<string, [label: string, initial: string]>;

interface BlockDefinition {
  id: string;
  label: string;
  text: Fields;
  images: Fields;
  hidden?: boolean;
}

export interface SiteLayoutBlock {
  id: string;
  label: string;
  visible: boolean;
  fields: Fields;
  media: Fields;
  text: Record<string, string>;
  images: Record<string, string>;
  mediaMeta: Record<string, Partial<SiteMediaMeta>>;
}

export const desktopAsset = (name: string) => '/storefront/desktop/' + name;
const asset = desktopAsset;
const block = (id: string, label: string, text: Fields, images: Fields = { photo: ['Фото', ''] }, hidden = false): BlockDefinition =>
  ({ id, label, text, images, hidden });
const heading = (title: string, body = ''): Fields => ({ title: ['Заголовок', title], body: ['Текст', body] });
const numberedFields = (key: string, label: string, count: number): Fields =>
  Object.fromEntries(Array.from({ length: count }, (_, index) => [key + (index + 1), [label + ' ' + (index + 1), '']]));
const numberedImages = (key: string, label: string, names: string[]): Fields =>
  Object.fromEntries(names.map((name, index) => [key + (index + 1), [label + ' ' + (index + 1), asset(name)] as [string, string]]));
export const brandSocialNetworks = {
  vk: 'ВКонтакте', telegram: 'Telegram', max: 'MAX', youtube: 'YouTube', dzen: 'Дзен', instagram: 'Instagram', tiktok: 'TikTok',
} as const;
const hero = (title = 'SARKISIAN') => block('hero', 'Первый экран', {
  ...heading(title, 'Премиальный бренд для мастеров маникюра, который понимает профессию изнутри\nМатериалы, которые помогают работать быстрее и увереннее'),
  slogan: ['Подпись справа', 'От мастера — к мастерам'],
});
const splitClub = (id: string, label: string) => block(id, label, {
  first: ['Первая строка', 'SARK'], second: ['Вторая строка', 'ISIAN'], third: ['Третья строка', 'CLUB'],
  body: ['Текст сверху', 'Покупайте любимое'], note: ['Текст снизу', 'Получайте больше'],
  action: ['Кнопка регистрации', 'Вступить в клуб'], secondary: ['Ссылка на клуб', 'О клубе'],
});
const founder = block('story', 'Светлана Саркисян', {
  first: ['Имя', 'Светлана'], last: ['Фамилия', 'Саркисян'],
  body: ['Вступление', 'В её работе встречаются два направления: практика мастера и создание\nпрофессиональных материалов для ногтевого сервиса.'],
  role: ['Первая роль', 'Основатель\nбренда'], blogger: ['Вторая роль', 'Блогер'], master: ['Третья роль', 'Мастер\nманикюра'],
  title: ['Заголовок истории', 'Понимаем профессию изнутри'],
  story: ['История', 'Опыт ежедневной работы стал основой бренда.\nSARKISIAN выпускает материалы для маникюра под\nличным контролем Светланы — с вниманием к тому,\nкак продукт ведёт себя в руках мастера.'],
  note: ['Подпись', 'Бренд объединяет материалы\nи инструменты для мастеров, которые\nценят понятный выбор и внимательное\nотношение к своей работе.'],
}, { portrait: ['Портрет', asset('founder-portrait.webp')] });
const homeBenefits = [
  ['Быстрая доставка', 'Передаём заказ в сборку сразу после\nоплаты и сообщаем о каждом этапе'],
  ['Качество', 'Оригинальная продукция напрямую от\nSARKISIAN BRAND — с контролем каждой партии'],
  ['Sarkisian Club', 'Бонусы за покупки. Возвращаем часть\nзаказа баллами для следующих покупок'],
  ['Экспертиза', 'Продукты проверены Светланой Саркисян в реальной\nежедневной работе и созданы для мастеров'],
];
const referralStory = block('referral', 'От мастера — друзьям', {
  ...heading('От мастера — друзьям', defaultSiteContent.home.referral.body),
  action: ['Подпись кнопки', 'Как это работает?'],
}, {
  left: ['Фото слева', asset('referral-materials.webp')],
  right: ['Фото справа', asset('referral-tools.webp')],
});
const headerMenu = block('menu', 'Пункты меню', {
  referrals: ['Реферальная программа', 'Реферальная\nпрограмма'],
  about: ['О бренде', 'О бренде'],
  booking: ['Приложение ТУТ', 'Приложение\nТУТ'],
  bookingUrl: ['Адрес онлайн-записи', '/booking'],
  catalog: ['Каталог', 'Каталог'],
  partners: ['Сотрудничество', 'Сотрудничество\nс нами'],
  courses: ['Курсы', 'Курсы'],
  account: ['Вход в кабинет', 'Личный\nкабинет'],
});
const siteLayoutPages = {
  home: { label: 'Главная', path: '/', blocks: [
    hero(),
    block('manifesto', 'О бренде', {
      ...heading('О бренде', 'Премиальный бренд для мастеров\nманикюра, который понимает\nпрофессию изнутри.\nМатериалы, которые помогают\nработать быстрее\nи увереннее.'),
      mark: ['Вертикальная подпись', 'SARKISIAN'],
      note: ['Текст под фотографией', 'Мы не просто продаём\n— мы производим профессиональные\nматериалы под личным контролем\nСветланы Саркисян. Только решения,\nкоторые действительно удобны\nв ежедневной работе.'],
    }, {
      portrait: ['Первое фото', asset('brand-4845.jpg')],
      second: ['Второе фото', asset('brand-5194.jpg')],
      third: ['Третье фото', asset('brand-5277.jpg')],
    }),
    founder,
    block('bestsellers', 'Продукты', {
      ...heading('Продукты', 'В каталоге представлены гели, гель-лаки, базы, топы, фрезы и инструменты.\nВ карточках товаров можно посмотреть фотографии, описание, стоимость и доступные варианты.'),
      action: ['Кнопка каталога', 'Смотреть все'], note: ['Текст под подборкой', 'Выбирайте продукты под привычную технику и задачи.\nЕсли сомневаетесь, напишите нам: поможем разобраться\nв ассортименте, не обещая универсального решения для всех.'],
    }),
    block('benefits', 'Почему нас выбирают', {
      title: ['Первая строка', 'Почему'], second: ['Вторая строка', 'нас? выбирают'], action: ['Кнопка каталога', 'Заказать'],
      ...Object.fromEntries(homeBenefits.flatMap(([title, body], index) => [
        ['title-' + index, ['Заголовок ' + (index + 1), title]],
        ['body-' + index, ['Текст ' + (index + 1), body]],
      ])),
    }),
    block('jar', 'Баночка геля', {
      hint: ['Подсказка', 'Нажмите на банку'],
      replay: ['Кнопка повтора', 'Защитный слой'],
      lid: ['Кнопка крышки', 'Крышка'],
      label: ['Название изделия', 'Банка геля Sarkisian'],
    }, { poster: ['Изображение вместо 3D', ''] }),
    block('tools', 'Выберите инструмент', {
      ...heading('Выберите инструмент', 'Популярное у мастеров'),
      gel: ['Название геля', 'Гель'], geltext: ['Описание геля', 'Материал для моделирования и укрепления ногтей.'],
      burr: ['Название фрезы', 'Фреза'], burrtext: ['Описание фрезы', 'Для аккуратной обработки в аппаратной технике.'],
      scissors: ['Название ножниц', 'Ножницы'], scissorstext: ['Описание ножниц', 'Для точной работы с кутикулой.'],
      details: ['Кнопка карточки товара', 'Подробнее'],
      add: ['Кнопка покупки', 'В корзину'],
      added: ['Подпись после добавления', 'В корзине'],
      action: ['Кнопка каталога', 'Посмотреть в каталоге'],
    }, {
      gel: ['Гель в открытой баночке', asset('tool-gel.webp')], lid: ['Крышка', asset('tool-lid.webp')],
      closed: ['Закрытая баночка', asset('tool-closed.webp')],
      empty: ['Пустая баночка', asset('tool-empty.webp')],
      burr: ['Фреза', asset('tool-burr.webp')], scissors: ['Ножницы', asset('tool-scissors.webp')],
    }),
    block('game', 'Игра', {
      ...heading('Поймай\nпромокод', 'Двигайте баночку мышкой или пальцем и соберите 10 капель геля. В студии можно накопить монеты на скидку.'),
      action: ['Кнопка игры', 'Играть'], hint: ['Подсказка', 'Управляйте мышкой, пальцем или стрелками'],
      caught: ['Счётчик капель', 'Поймано'], missed: ['Счётчик промахов', 'Промахи'],
      win: ['Текст после победы', 'Все капли пойманы!'], loss: ['Текст окончания игры', 'Капли закончились'],
      retry: ['Повтор игры', 'Играть снова'], studio: ['Кнопка студии', 'Перейти в студию за наградами'],
    }, { jar: ['Изображение игровой баночки', ''] }),
    block('business', 'Для бизнеса', {
      ...heading('Для\nбизнеса', 'Закупайте профессиональные\nматериалы и управляйте записью\nклиентов в одном аккаунте'),
      note: ['Вторая подпись', 'Сильные материалы. Удобный\nбизнес.'],
      salon: ['Ссылка на кабинет салона', 'Мой\nсалон'], purchases: ['Ссылка на закупки', 'Закупки\nSARKISIAN'], action: ['Кнопка подключения', 'Открыть'],
    }, {
      gel: ['Миниатюра 1', asset('business-gel.webp')], base: ['Миниатюра 2', asset('business-base.webp')],
      tools: ['Миниатюра 3', asset('business-tools.webp')], main: ['Большое фото', asset('business-scene.webp')],
    }),
    block('club', 'SARKISIAN CLUB', {
      ...splitClub('club', 'SARKISIAN CLUB').text,
      action: ['Кнопка регистрации', 'Зарегистрироваться'],
      balance: ['Преимущество слева', 'Баланс и история начислений\nвсегда под рукой'],
      level: ['Преимущество в центре', 'Уровень участия и условия\nпрограммы в кабинете'],
      bonus: ['Преимущество справа', 'Бонусы за покупки\nдля следующих заказов'],
    }),
    { ...referralStory, text: {
      ...referralStory.text,
      ...heading('От мастера – друзьям', 'Расскажите друзьям о SARKISIAN по персональной ссылке.\nЗа подходящие покупки приглашённых клиентов получайте бонусы\nдля следующих заказов на сайте.'),
    } },
    block('bloggers', 'Для блогеров', {
      ...heading('Для\nблогеров', 'За привлечение нового салона или бизнеса\nпредусмотрена отдельная фиксированная награда'),
      action: ['Кнопка', 'Узнать подробнее'],
      salon: ['Подпись о салонах', 'За привлечение\nнового салона'],
      reward: ['Подпись о награде', 'Фиксированная\nнаграда'],
      earn: ['Подпись о выплатах', 'Получайте денежное\nвознаграждение'],
      track: ['Подпись о рекомендациях', 'Следите за\nрекомендациями'],
      share: ['Подпись об аудитории', 'Делитесь опытом\nс аудиторией'],
    }, { poster: ['Фото или постер', ''] }),
    block('world', 'По всему миру', {
      ...heading('SARKISIAN\nпо всему\nмиру'),
      count: ['Подпись числа', 'стран и регионов'], rotate: ['Подпись ползунка', 'Проведите'],
      slider: ['Доступное название ползунка', 'Повернуть глобус'],
      places: ['Города и страны, по одному в строке', 'Краснодар\nМосква\nСанкт-Петербург\nАрмения\nДубай, ОАЭ\nИспания\nФранция\nГермания\nПольша\nИталия\nНью-Йорк\nМайами\nЛос-Анджелес'],
    }, { globe: ['Изображение вместо интерактивной планеты', ''] }),
    block('faq', 'Вопросы и ответы', {
      ...heading('FAQ', 'Вопросы'),
      first: ['Вопрос 1', 'Где можно купить товар?'], firstanswer: ['Ответ 1', 'Оформите заказ в каталоге SARKISIAN. Материалы также представлены на Ozon и Wildberries.'],
      second: ['Вопрос 2', 'Как выбрать гель, если я только начинаю?'], secondanswer: ['Ответ 2', 'Выбирайте гель по назначению. В карточках каталога указаны техника применения и доступные объёмы. Если сомневаетесь, напишите нам.'],
      third: ['Вопрос 3', 'Можно ли вернуть неоткрытый материал?'], thirdanswer: ['Ответ 3', 'Условия и порядок оформления указаны в разделе «Правила возврата». Если вы хотите оформить возврат, свяжитесь с нами.'],
      fourth: ['Вопрос 4', 'Как получить цену для мастеров и салонов?'], fourthanswer: ['Ответ 4', 'Подключитесь к клубу или оставьте заявку для салона на странице сотрудничества.'],
      fifth: ['Вопрос 5', 'Когда вы отправляете заказ?'], fifthanswer: ['Ответ 5', 'Срок зависит от способа получения и наличия товаров. После оформления следите за статусом заказа в личном кабинете.'],
    }),
    block('categories', 'Категории', { ...heading('Категории'), action: ['Кнопка', 'Весь каталог'] }, undefined, true),
  ] },
  catalog: { label: 'Каталог', path: '/catalog', blocks: [
    block('hero', 'Первый экран', {
      ...heading('SARKISIAN', 'Премиальный бренд для мастеров маникюра, который понимает профессию изнутри\nМатериалы, которые помогают работать быстрее и увереннее'),
      slogan: ['Подпись справа', 'От мастера — к мастерам'],
    }),
    block('popular', 'Популярные товары', { title: ['Название секции', 'Популярные'], body: ['Описание секции', ''] }),
    block('filters', 'Заголовок и фильтры', heading('Каталог')),
    block('products', 'Сетка товаров', { ...heading('Товары'), empty: ['Пустой результат', 'Товары не найдены'], hint: ['Подсказка при пустом результате', 'Измените параметры или сбросьте фильтры.'] }),
  ] },
  product: { label: 'Карточка товара', path: '', blocks: [
    block('hero', 'Фотографии и покупка', { ...heading('SARKISIAN BRAND'), action: ['Кнопка покупки', 'Добавить в корзину'] }),
    block('details', 'Описание и характеристики', heading('О товаре')),
    block('story', 'Фото материалов', heading('', ''), { left: ['Первое фото', asset('product-brush.webp')], right: ['Второе фото', asset('product-swatch.webp')] }),
    block('recommendations', 'Похожие товары', heading('Смотрите также')),
  ] },
  about: { label: 'О бренде', path: '/about', blocks: [
    hero(),
    block('manifesto', 'Создано мастером', heading('Создано мастером для мастеров', defaultSiteContent.home.story.body), { portrait: ['Фото', asset('about-portrait.webp')] }),
    { ...founder, images: { portrait: ['Портрет', asset('founder-cutout.webp')] } },
    block('socials', 'Социальные сети', {
      ...heading('Соцсети бренда'),
      ...Object.fromEntries(Object.entries(brandSocialNetworks).map(([key, label]) => [key, ['Ссылка на ' + label, '']])),
    }),
    block('values', 'Тексты о бренде', heading('Понимаем профессию изнутри')),
    block('production', 'Производство', heading('Производство', 'От выбора сырья и смешивания до розлива, контроля цвета, упаковки и отгрузки.')),
  ] },
  referrals: { label: 'Реферальная программа', path: '/club/referrals', blocks: [
    block('hero', 'SARKISIAN CLUB', {
      ...splitClub('hero', '').text, body: ['Текст справа', 'Реферальная программа SARKISIAN — это способ получать бонусы за рекомендации.\nДелитесь персональной ссылкой с коллегами и клиентами — мы начисляем\nвознаграждение за каждую покупку приглашённых. От мастера — мастерам.'],
      note: ['Текст слева', 'Как это работает\nПолучите личный код в кабинете и отправьте его\nколлеге или клиенту. После первой покупки по\nвашей ссылке бонусы появятся на балансе.'],
      subtext: ['Текст под заголовком', 'Мастера копят баллы на следующие заказы, авторы получают денежное вознаграждение, салоны — оптовые условия.'],
    }),
    block('manifesto', 'Один клуб', {
      ...heading('Один клуб', 'Для мастеров, салонов и авторов: бонусы, удобные закупки и понятное партнёрство в одном пространстве.'),
      left: ['Заголовок слева', 'Выбери'], right: ['Заголовок справа', 'свой формат'],
      action: ['Кнопка', 'Зарегистрироваться'], secondary: ['Ссылка в кабинет', 'Мой кабинет'],
      balance: ['Преимущество слева', 'Баланс и история начислений всегда под рукой'],
      level: ['Преимущество в центре', 'Уровень участия и условия программы в кабинете'],
      bonus: ['Преимущество справа', 'Бонусы за покупки для следующих заказов'],
    }),
    splitClub('club', 'Вступление в клуб'),
    referralStory,
    block('formats', 'Форматы участия', {
      ...heading('Клуб\nподстраивается\nпод вашу работу', 'Выберите направление и откройте возможности, которые подходят именно вам.'),
      buyers: ['Покупателям', 'Для покупателей'], salons: ['Бизнесу', 'Для бизнеса'], authors: ['Авторам', 'Для блогеров'],
      action: ['Подпись кнопки', 'О клубе'],
    }, { buyers: ['Фото для покупателей', asset('referral-materials.webp')], salons: ['Фото для бизнеса', asset('business-scene.webp')], authors: ['Фото для блогеров', '/storefront/svetlana-creator-youtube.jpg'] }),
    block('action', 'Заключительный блок', { ...heading('Выберите направление, а дальше мы поможем', 'Если остались вопросы, команда SARKISIAN подскажет подходящий формат.'), action: ['Кнопка кабинета', 'Моя ссылка и бонусы'], secondary: ['Ссылка на контакты', 'Задать вопрос'] }),
  ] },
  club: { label: 'О клубе', path: '/club', blocks: [
    block('hero', 'Приглашение в клуб', { ...heading('SARKISIAN CLUB', 'Для мастеров, салонов и авторов: бонусы, удобные закупки и партнёрство в одном пространстве.'), action: ['Кнопка регистрации', 'Вступить в клуб'], secondary: ['Ссылка в кабинет', 'Мой кабинет'] }),
    block('directions', 'Направления клуба', heading('Клуб подстраивается под вашу работу'), {
      buyers: ['Для покупателей', asset('referral-materials.webp')], business: ['Для бизнеса', asset('business-scene.webp')], bloggers: ['Для блогеров', '/storefront/svetlana-creator-youtube.jpg'],
    }),
    block('contact', 'Помощь', { ...heading('Выберите направление, а дальше мы поможем'), action: ['Кнопка', 'Задать вопрос'] }),
  ] },
  partners: { label: 'Сотрудничество', path: '/partnerships', blocks: [
    block('hero', 'Первый экран', heading('Станьте\nчастью бренда', 'Четыре формата работы с SARKISIAN. Выберите свой — покажем условия, выгоду и как всё считается.')),
    block('formats', 'Форматы сотрудничества', {
      ...heading('Сотрудничество с SARKISIAN'),
      authors: ['Название для авторов', 'Блогер'], authorbody: ['Текст для авторов', 'Для авторов с аудиторией в соцсетях. Денежное вознаграждение за покупки по вашей ссылке.'],
      club: ['Название для амбассадоров', 'Амбассадор'], clubbody: ['Текст для амбассадоров', 'Для мастеров, которые советуют бренд коллегам. Скидка и бонусы за приглашённых мастеров.'],
      market: ['Название для оптовиков', 'Оптовик'], marketbody: ['Текст для оптовиков', 'Для тех, кто закупает материалы большими партиями. Оптовые цены и растущая скидка.'],
      business: ['Название для салонов', 'Салон красоты'], businessbody: ['Текст для салонов', 'Для салонов и студий с командой мастеров. Закупки, кабинет салона и онлайн-запись в одном аккаунте.'],
      action: ['Подпись кнопки', 'Смотреть условия'],
    }, { authors: ['Фото для авторов', '/storefront/svetlana-creator-youtube.jpg'], club: ['Фото для амбассадоров', asset('referral-materials.webp')], business: ['Фото для салонов', asset('business-scene.webp')], market: ['Фото для оптовиков', asset('referral-tools.webp')] }),
    block('creators', 'Для авторов и блогеров', {
      ...heading('Создавайте контент.\nРастите с брендом.', 'Делитесь опытом с аудиторией и развивайте рекомендации вместе с SARKISIAN.'),
      firstTitle: ['Преимущество 1', 'Персональная ссылка'], firstBody: ['Текст преимущества 1', 'Ваша ссылка и промокод для публикаций и личных рекомендаций.'],
      secondTitle: ['Преимущество 2', 'Денежное вознаграждение'], secondBody: ['Текст преимущества 2', 'Вознаграждение за подходящие покупки по вашим рекомендациям.'],
      thirdTitle: ['Преимущество 3', 'Аналитика рекомендаций'], thirdBody: ['Текст преимущества 3', 'Регистрации, заказы и результаты в личном кабинете.'],
      fourthTitle: ['Преимущество 4', 'Бонус за новый бизнес'], fourthBody: ['Текст преимущества 4', 'Отдельная фиксированная награда за привлечение нового салона или компании.'],
      action: ['Кнопка для авторов', 'Стать партнёром'],
    }, { poster: ['Фото автора', '/storefront/svetlana-creator-youtube.jpg'] }),
    block('earning', 'Способы заработка', {
      ...heading('Два способа зарабатывать вместе с SARKISIAN'),
      firstTitle: ['Первый способ', 'Покупки по вашей ссылке'], firstBody: ['Текст первого способа', 'Получайте вознаграждение за покупки клиентов, которые перешли по вашей ссылке.'],
      secondTitle: ['Второй способ', 'Новый салон или бизнес'], secondBody: ['Текст второго способа', 'Рекомендуйте SARKISIAN компаниям и получайте отдельную награду за подключение.'],
    }, { first: ['Изображение рекомендаций', asset('referral-materials.webp')], second: ['Изображение бизнеса', asset('business-scene.webp')] }),
    block('steps', 'Путь партнёра', {
      ...heading('От знакомства к партнёрству', 'Прозрачные условия и понятный старт для каждого автора.'),
      first: ['Шаг 1', 'Расскажите о себе и своей аудитории.'], second: ['Шаг 2', 'Получите персональную ссылку и материалы бренда.'], third: ['Шаг 3', 'Публикуйте рекомендации и отслеживайте вознаграждение.'],
    }),
    block('faq', 'Вопросы о сотрудничестве', {
      ...heading('Вопросы и ответы'),
      first: ['Вопрос 1', 'Кто может стать партнёром?'], firstanswer: ['Ответ 1', 'Мастера, авторы контента, салоны и компании, которым близки продукты SARKISIAN.'],
      second: ['Вопрос 2', 'Где видны результаты рекомендаций?'], secondanswer: ['Ответ 2', 'В личном кабинете партнёра: регистрации, покупки и начисления.'],
      third: ['Вопрос 3', 'Есть ли отдельная награда за бизнес?'], thirdanswer: ['Ответ 3', 'Да. За привлечение нового салона или компании предусмотрена отдельная фиксированная награда.'],
    }),
    block('action', 'Приглашение к сотрудничеству', { ...heading('Давайте создавать вместе', 'Расскажите о своей аудитории и предпочитаемом формате сотрудничества.'), action: ['Кнопка', 'Обсудить сотрудничество'] }, { photo: ['Фото заключительного блока', '/storefront/svetlana-creator-youtube.jpg'] }),
    block('abroad', 'Сотрудничество за рубежом', { ...heading('Скоро и за пределами России', 'По вопросам сотрудничества напишите команде SARKISIAN.'), action: ['Кнопка', 'Связаться'] }),
  ] },
  contacts: { label: 'Контакты', path: '/contacts', blocks: [
    block('hero', 'Первый экран', { ...heading('Давайте будем\nна связи', 'Поможем с выбором продукта, заказом и сотрудничеством. Выберите удобный способ связи.'), phone: ['Подпись телефона', 'Позвонить нам'], email: ['Подпись почты', 'Написать на почту'], action: ['Кнопка прямого письма', 'Отправить письмо'] }),
    block('form', 'Форма сообщения', { ...heading('Напишите нам'), action: ['Кнопка отправки', 'Отправить письмо'] }),
    block('details', 'Контактная информация', heading('Есть вопрос?\nПоможем.')),
  ] },
  courses: { label: 'Каталог курсов', path: '/courses', blocks: [
    block('hero', 'Первый экран', {
      ...heading('Скорость', 'Практический курс SARKISIAN по скоростной технике: от подготовки до покрытия, с разбором ошибок и отработкой на моделях.'),
      note: ['Подпись слева', 'Идеальные ногти за час — система быстрой и уверенной работы мастера.'],
      first: ['Первый текст справа', 'Подготовка, архитектура и покрытие в одном понятном алгоритме'],
      second: ['Второй текст справа', 'Скоростная техника без потери качества и внимания к деталям'],
      third: ['Третий текст справа', 'Видеоуроки, практические задания и обратная связь по работам'],
      action: ['Кнопка заявки', 'Подать заявку'], student: ['Ссылка для учениц', 'Моё обучение'],
      start: ['Подпись даты', 'Старт обучения'], back: ['Ссылка в магазин', 'Вернуться в магазин'],
    }, { left: ['Фото слева', asset('brand-gallery-1.jpg')], right: ['Большое фото справа', asset('brand-portrait.webp')] }),
    block('countdown', 'Дата и отсчёт до старта', {
      ...heading('Предварительный набор', 'До старта ближайшего потока осталось. После заявки команда уточнит программу и подходящий тариф.'),
      date: ['Дата старта в формате ГГГГ-ММ-ДД', '2027-02-01'],
      days: ['Подпись дней', 'дней'], hours: ['Подпись часов', 'часов'], minutes: ['Подпись минут', 'минут'],
    }),
    block('works', 'Отработки учениц', {
      ...heading('Отработки'), second: ['Вторая часть заголовка', 'учениц'],
    }, numberedImages('work', 'Фото работы', ['brand-gallery-1.jpg','brand-gallery-2.jpg','brand-gallery-3.jpg','product-brush.webp','product-swatch.webp','about-portrait.webp','referral-materials.webp','referral-tools.webp','brand-gallery-1.jpg','brand-gallery-2.jpg','brand-gallery-3.jpg','product-brush.webp','product-swatch.webp','about-portrait.webp','referral-materials.webp','referral-tools.webp'])),
    block('reviews', 'Отзывы', {
      ...heading('Отзывы', 'Работы и впечатления учениц после обучения. Фото и видео можно заменить в редакторе блока.'),
      photo: ['Подпись фото', 'Фотоотзыв'], video: ['Подпись видео', 'Видеоотзыв'],
      ...numberedFields('video', 'Ссылка на видео MP4 или WebM', 4),
    }, {
      ...numberedImages('photo', 'Фотоотзыв', ['brand-gallery-2.jpg','brand-gallery-3.jpg','about-portrait.webp','brand-portrait.webp']),
      ...numberedImages('poster', 'Обложка видео', ['brand-gallery-1.jpg','founder-portrait.webp','business-scene.webp','referral-materials.webp']),
    }),
    block('courses', 'Список курсов', heading('Выберите курс', 'Программы и условия доступа — в карточке курса.')),
    block('tariffs', 'Тарифы', {
      ...heading('Тарифы', 'Выберите срок доступа и посмотрите программу обучения.'),
      action: ['Кнопка тарифа', 'Посмотреть тариф'], empty: ['Текст при пустом списке', 'Тарифы появятся после публикации курса.'],
    }),
    block('comparison', 'Сравнение тарифов', {
      ...heading('Сравнение тарифов'), price: ['Подпись цены', 'Стоимость'], access: ['Подпись срока', 'Срок доступа'],
    }),
    block('faq', 'Вопросы об обучении', {
      ...heading('Вопросы'),
      first: ['Вопрос 1', 'Как открыть уроки?'],
      firstanswer: ['Ответ 1', 'После подтверждения оплаты курс появится в разделе «Моё обучение».'],
      second: ['Вопрос 2', 'Где посмотреть программу?'],
      secondanswer: ['Ответ 2', 'Откройте карточку курса. В ней перечислены модули, уроки и доступные тарифы.'],
      third: ['Вопрос 3', 'Как долго будут доступны уроки?'],
      thirdanswer: ['Ответ 3', 'Срок указан в условиях выбранного тарифа.'],
      fourth: ['Вопрос 4', 'Как задать вопрос команде?'],
      fourthanswer: ['Ответ 4', 'Оставьте контакты в форме ниже. Мы ответим на вопросы о курсе.'],
    }),
    block('application', 'Заявка на обучение', {
      ...heading('Начнём?'), action: ['Кнопка отправки', 'Подать заявку'], subject: ['Тема для команды', 'Заявка на обучение SARKISIAN'],
    }),
  ] },
  course: { label: 'Страница курса', path: '', blocks: [
    block('hero', 'Обложка и название', { ...heading(''), action: ['Кнопка ученика', 'Моё обучение'] }),
    block('program', 'Программа', heading('Программа курса', 'Откройте доступные уроки, чтобы познакомиться с форматом.')),
    block('tariffs', 'Тарифы', heading('Выберите тариф', 'Сравните стоимость и срок доступа.')),
  ] },
  cart: { label: 'Корзина и оформление', path: '/cart', blocks: [
    block('hero', 'Заголовок заказа', { ...heading('Корзина'), note: ['Подпись заказа', 'Ваш заказ'] }),
    block('checkout', 'Оформление заказа', {
      ...heading('', ''), contact: ['Шаг контактов', 'Контактные данные'], delivery: ['Шаг доставки', 'Доставка'],
      review: ['Шаг подтверждения', 'Проверка и оплата'], empty: ['Пустая корзина', 'В корзине пока пусто.'],
      emptybody: ['Подсказка для пустой корзины', 'Загляните в каталог, там есть с чего начать.'], action: ['Кнопка каталога', 'В каталог'],
    }),
    block('recommendations', 'Рекомендации товаров', heading('С этим товаром заказывают')),
    block('help', 'Помощь с заказом', { ...heading('Поможем с заказом', 'Если есть вопросы о доставке или оплате, напишите нам.'), action: ['Кнопка контактов', 'Связаться'] }, undefined, true),
  ] },
  account: { label: 'Личный кабинет', path: '/account', blocks: [
    block('hero', 'Заголовок кабинета', { ...heading('Личный кабинет', 'Заказы, адреса и ваши данные — в одном месте.'), action: ['Кнопка каталога', 'Продолжить покупки'] }),
    block('account', 'Обзор и разделы кабинета', {
      ...heading('Рады видеть вас', 'Войдите, чтобы видеть свои заказы, бонусы и сохранённые адреса.'),
      login: ['Кнопка входа', 'Войти'], register: ['Кнопка регистрации', 'Зарегистрироваться'],
      overview: ['Раздел «Обзор»', 'Обзор'], orders: ['Раздел заказов', 'Мои заказы'], giftcards: ['Раздел подарочных карт', 'Подарочные карты'],
      loyalty: ['Раздел бонусов', 'Бонусы'], referrals: ['Раздел рекомендаций', 'Пригласить друзей'], bloggers: ['Раздел авторов', 'Блогерам'],
      addresses: ['Раздел адресов', 'Адреса'], profile: ['Раздел профиля', 'Мои данные'], notifications: ['Раздел уведомлений', 'Уведомления'],
    }),
    block('help', 'Помощь', { ...heading('Мы рядом, если нужна помощь.', ''), action: ['Кнопка контактов', 'Связаться с нами'] }),
  ] },
  business: { label: 'Для бизнеса', path: '/business', blocks: [
    block('hero', 'Первый экран', { ...heading('Сильные материалы.\nУдобный бизнес.', 'Закупайте профессиональные материалы и управляйте салоном в одном аккаунте.'), action: ['Подключение', 'Подключить кабинет'], secondary: ['Вход', 'Уже с нами? Войти'] }, { photo: ['Фото', asset('business-scene.webp')] }),
    block('features', 'Преимущества для салона', {
      ...heading('Меньше рутины.\nБольше клиентов.', 'Материалы, закупки и запись клиентов собраны в одном рабочем пространстве.'),
      firstTitle: ['Первая карточка', 'Закупки по персональным ценам'], firstBody: ['Текст первой карточки', 'Профессиональные материалы и условия для вашей компании.'],
      secondTitle: ['Вторая карточка', 'Кабинет «Мой салон»'], secondBody: ['Текст второй карточки', 'Расписание, клиенты, услуги и команда в одном месте.'],
      thirdTitle: ['Третья карточка', 'Онлайн-запись'], thirdBody: ['Текст третьей карточки', 'Клиенты выбирают удобное время на вашей странице или в виджете.'],
    }, { first: ['Изображение закупок', asset('business-gel.webp')], second: ['Изображение кабинета', asset('business-tools.webp')], third: ['Изображение записи', asset('business-scene.webp')] }),
    block('spaces', 'Два пространства', heading('Два пространства.\nОдин аккаунт.', 'Переключайтесь между закупками SARKISIAN и управлением своим салоном без второго входа.')),
    block('salon', 'Кабинет салона', { ...heading('Ведите салон в одном кабинете', 'Управляйте расписанием, клиентами, услугами и командой. Публикуйте свою страницу записи или установите виджет на сайт.'), action: ['Кнопка', 'Мой салон'] }, { photo: ['Фото', asset('business-tools.webp')] }),
    block('purchases', 'Профессиональные закупки', { ...heading('Заказывайте по персональной цене', 'Условия бизнеса, актуальные остатки и история заказов доступны в кабинете.'), action: ['Кнопка', 'Закупки SARKISIAN'] }, { photo: ['Фото', asset('business-gel.webp')] }),
    block('booking', 'Онлайн-запись', { ...heading('Ваша запись.\nВаш бренд.', 'Публикуйте страницу записи с вашими услугами, расписанием и контактами или добавьте виджет на сайт.'), action: ['Кнопка настройки записи', 'Настроить онлайн-запись'] }, { photo: ['Изображение страницы записи', asset('booking-service.png')] }),
    block('supplies', 'Поставки для бизнеса', { ...heading('Поставки на согласованных условиях', 'Заказывайте материалы по персональным ценам, отслеживайте статус и повторяйте заказы в кабинете.'), action: ['Кнопка закупок', 'Перейти к закупкам'] }, { photo: ['Изображение поставок', asset('business-gel.webp')] }),
    block('steps', 'Шаги подключения', {
      ...heading('Начать просто', 'Три шага до рабочего кабинета вашей компании.'),
      first: ['Шаг 1', 'Зарегистрируйте компанию и расскажите о своей работе.'], second: ['Шаг 2', 'Настройте услуги, команду и профиль закупок.'], third: ['Шаг 3', 'Принимайте заказы и записывайте клиентов онлайн.'],
    }),
    block('faq', 'Вопросы для бизнеса', {
      ...heading('Остались вопросы?'),
      first: ['Вопрос 1', 'Нужна ли отдельная учётная запись для закупок?'], firstanswer: ['Ответ 1', 'Нет. Закупки и кабинет салона доступны в одном аккаунте организации.'],
      second: ['Вопрос 2', 'Можно ли подключить онлайн-запись на своём сайте?'], secondanswer: ['Ответ 2', 'Да. Используйте отдельную страницу записи или установите виджет.'],
      third: ['Вопрос 3', 'Можно ли подключить сотрудников?'], thirdanswer: ['Ответ 3', 'Да. Владелец приглашает команду и настраивает доступы в кабинете.'],
    }),
    block('signup', 'Подключение', { ...heading('Давайте познакомимся', 'Расскажите о своём салоне или компании — поможем подключить закупки и онлайн-запись.'), action: ['Кнопка', 'Зарегистрировать бизнес'] }),
  ] },
  booking: { label: 'Приложение ТУТ', path: '/booking', blocks: [
    block('hero', 'Реклама приложения', {
      ...heading('Приложение ТУТ', 'Онлайн-запись для ваших клиентов: услуги, мастера и свободное время в одном удобном приложении.'),
      action: ['Основная кнопка', 'Подключить приложение'], secondary: ['Вход для бизнеса', 'Уже работаете с нами? Войти'],
    }, { photo: ['Изображение приложения', asset('booking-time.png')] }),
    block('features', 'Возможности приложения', {
      ...heading('Запись, которая работает на ваш бренд', 'Клиент видит актуальные услуги и время, а вы управляете расписанием из кабинета.'),
      firstTitle: ['Преимущество 1', 'Онлайн-запись 24/7'], firstBody: ['Текст преимущества 1', 'Клиенты выбирают услугу и время без звонков и ожидания ответа.'],
      secondTitle: ['Преимущество 2', 'Ваши услуги и мастера'], secondBody: ['Текст преимущества 2', 'Публикуйте цены, продолжительность и доступных специалистов.'],
      thirdTitle: ['Преимущество 3', 'Страница и виджет'], thirdBody: ['Текст преимущества 3', 'Делитесь ссылкой или добавьте форму записи на свой сайт.'],
    }, { first: ['Изображение записи', asset('booking-service.png')], second: ['Изображение услуг', asset('booking-time.png')], third: ['Изображение виджета', asset('booking-manage.png')] }),
    block('steps', 'Начало работы', {
      ...heading('Запустите запись за три шага', 'Настройка занимает несколько минут и не требует разработки.'),
      first: ['Шаг 1', 'Создайте кабинет компании и добавьте команду.'], second: ['Шаг 2', 'Укажите услуги, цены и рабочее время.'], third: ['Шаг 3', 'Опубликуйте страницу и поделитесь ссылкой с клиентами.'],
    }),
    block('action', 'Приглашение подключиться', { ...heading('Ваши клиенты уже ищут время для записи', 'Дайте им удобный способ выбрать вас. Подключите приложение ТУТ и начните принимать онлайн-записи.'), action: ['Кнопка', 'Создать кабинет'] }, { photo: ['Фото заключительного блока', asset('booking-manage.png')] }),
  ] },
  'b2b-login': { label: 'Вход для бизнеса', path: '/b2b-login', blocks: [
    block('brand', 'Информация о кабинете', heading('Вход для бизнеса', 'Используйте учётную запись владельца или сотрудника организации.'), { logo: ['Логотип', asset('logo.png')] }),
    block('form', 'Вход', { ...heading('Один кабинет для владельца и команды', ''), email: ['Подпись email', 'Email'], password: ['Подпись пароля', 'Пароль'], action: ['Кнопка входа', 'Войти в кабинет'], register: ['Ссылка на регистрацию', 'Зарегистрировать салон или бизнес'] }),
  ] },
  header: { label: 'Шапка сайта', path: '/', blocks: [
    block('logo', 'Логотип в шапке', { title: ['Подпись логотипа', 'SARKISIAN'] }, { logo: ['Логотип', asset('logo.png')] }),
    headerMenu,
    block('region', 'Выбор региона', { title: ['Подпись', 'Регион'] }, { flag: ['Флаг России', '/storefront/home/russian-flag.png'] }),
  ] },
  footer: { label: 'Футер сайта', path: '/', blocks: [
    block('footer-marks', 'Логотипы в футере', { title: ['Большая надпись', 'SARKISIAN'] }, { logo: ['Маленький логотип', asset('footer-logo.png')] }),
    block('footer-links', 'Ссылки в футере', { ...headerMenu.text, partners: ['Сотрудничество', 'Сотрудничество'], contact: ['Контакты', 'Связаться'] }),
    block('footer-legal', 'Юридические ссылки', { title: ['Подпись компании', 'SARKISIAN BRAND'] }),
  ] },
  appearance: { label: 'Фон и персонаж', path: '/', blocks: [
    block('background', 'Фон сайта', {}, { texture: ['Фактура', asset('concrete.jpg')] }),
    block('mascot', 'Светлана на сайте', { title: ['Подпись кнопки', 'Связаться с SARKISIAN'] }, { character: ['Изображение персонажа', asset('founder-mascot.webp')] }),
  ] },
} satisfies Record<string, { label: string; path: string; blocks: BlockDefinition[] }>;

export { siteLayoutPages };
export type SiteLayoutPage = keyof typeof siteLayoutPages;

function layoutValues(fields: Fields, saved: Record<string, string> | undefined, legacy: Record<string, string>, images: boolean) {
  return Object.fromEntries(Object.entries(fields).map(([key, [, initial]]) => {
    const value = saved?.[key];
    return [key, typeof value === 'string' && (images ? value === '' || safeSiteContentUrl(value, true) : value.length <= 3000)
      ? value : legacy[key] ?? initial];
  }));
}

/** An old home configuration continues to apply until a block field is edited in the layout editor. */
function legacyHomeFields(id: string, content: SiteContent): Record<string, string> {
  const home = content.home;
  switch (id) {
    case 'manifesto': return {
      ...(home.manifesto.text !== defaultSiteContent.home.manifesto.text ? { body: home.manifesto.text } : {}),
      ...(home.story.body !== defaultSiteContent.home.story.body ? { note: home.story.body } : {}),
    };
    case 'story': return home.story.portraitUrl === defaultSiteContent.home.story.portraitUrl ? {} : { portrait: home.story.portraitUrl };
    case 'bestsellers': return { action: home.bestsellers.buttonLabel, ...(home.bestsellers.title === defaultSiteContent.home.bestsellers.title ? {} : { title: home.bestsellers.title }) };
    case 'business': return home.business.body === defaultSiteContent.home.business.body && !home.business.visualImageUrl ? {} :
      { body: home.business.body, ...(home.business.visualImageUrl ? { main: home.business.visualImageUrl } : {}) };
    case 'club': return { body: home.club.title, note: home.club.accent, action: home.club.joinLabel, secondary: home.club.aboutLabel };
    case 'referral': return { body: home.referral.body, ...(home.referral.visualImageUrl ? { left: home.referral.visualImageUrl } : {}) };
    case 'bloggers': return {
      ...(home.bloggers.body !== defaultSiteContent.home.bloggers.body ? { body: home.bloggers.body } : {}),
      ...(home.bloggers.visualImageUrl && home.bloggers.visualImageUrl !== defaultSiteContent.home.bloggers.visualImageUrl ? { poster: home.bloggers.visualImageUrl } : {}),
    };
    case 'benefits': return Object.fromEntries(home.benefits.slice(0, 4).flatMap((item, i) =>
      (['title', 'body'] as const).flatMap(key => item[key] !== defaultSiteContent.home.benefits[i]?.[key] ? [[key + '-' + i, item[key]]] : [])));
    case 'categories': return { title: home.categories.title, action: home.categories.buttonLabel };
    default: return {};
  }
}

export function resolveSiteLayout(page: SiteLayoutPage, content: SiteContent, layouts = content.layouts): SiteLayoutBlock[] {
  const definitions: BlockDefinition[] = siteLayoutPages[page].blocks;
  const saved = layouts[page];
  const legacyOrder: readonly string[] = page === 'home' && content.home.order.join() !== defaultSiteContent.home.order.join() ? content.home.order : [];
  const legacyHidden: readonly string[] = page === 'home' ? content.home.hidden : [];
  const order = [...(saved?.order || legacyOrder)];
  if (page === 'home' && !order.includes('jar') && order.includes('tools')) {
    order.splice(order.indexOf('tools'), 0, 'jar');
  }
  const ids = [...new Set([...order, ...definitions.map(item => item.id)])];
  return ids.flatMap(id => {
    const def = definitions.find(item => item.id === id);
    if (!def) return [];
    const legacy = page === 'home' ? legacyHomeFields(id, content) : {};
    const config = saved?.blocks?.[id];
    const defaultHidden = def.hidden && !legacyOrder.includes(id);
    return [{
      id, label: def.label,
      visible: saved?.hidden ? !saved.hidden.includes(id) : !defaultHidden && !legacyHidden.includes(id),
      fields: def.text, media: def.images,
      text: layoutValues(def.text, config?.text, legacy, false),
      images: layoutValues(def.images, config?.images, legacy, true),
      mediaMeta: config?.mediaMeta || {},
    }];
  });
}

export function siteMediaAttributes(mediaMeta: Record<string, Partial<SiteMediaMeta>> | undefined, key: string, fallbackAlt = '') {
  const item = mediaMeta?.[key];
  return {
    alt: item?.alt ?? fallbackAlt,
    style: { objectPosition: `${item?.focusX ?? 50}% ${item?.focusY ?? 50}%` },
  };
}
