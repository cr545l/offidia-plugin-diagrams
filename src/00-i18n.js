// ---- Words --------------------------------------------------------------------------------------------
const NAMES = { excalidraw: 'Excalidraw', drawio: 'draw.io' }
const t = offidia.i18n({
  en: {
    kw: 'chart flow', hint: 'Diagram you edit right in the page', snap: '{name} diagram', empty: 'Empty diagram', create: 'New diagram', open: 'Open file…', edit: 'Edit', done: 'Done', discard: 'Close without saving', retry: 'Try again',
    copy: 'Copy SVG', copyTip: 'Copies the picture as SVG text, with the editable diagram inside. To save it as a file, right-click the picture.', copied: 'Copied as SVG. The editable diagram is inside.', copyFail: 'The browser did not allow copying.',
    loading: 'Opening the editor…', loadingDrawio: 'Downloading the draw.io editor (about 7 MB)…', fail: 'The editor did not open.', failDrawio: 'The draw.io editor could not be downloaded. Editing needs an internet connection; looking at the diagram does not.',
    badFile: 'This is not a file {name} can edit.', otherKind: 'This is a {name} file. Add a {name} block to open it.', full: 'Too large to save: a diagram can hold about 250 KB. Remove or shrink images, or split it.',
    saveFail: 'Not saved: {why}', waiting: 'The last change is not saved yet. It will be when you turn editing on again.',
  },
  ko: {
    kw: '다이어그램 순서도 흐름도 그림 도표 구성도', hint: '페이지에서 바로 편집하는 다이어그램', snap: '{name} 다이어그램', empty: '빈 다이어그램', create: '새 다이어그램', open: '파일 열기…', edit: '편집', done: '완료', discard: '저장하지 않고 닫기', retry: '다시 시도',
    copy: 'SVG 복사', copyTip: '편집할 수 있는 다이어그램이 담긴 SVG 텍스트로 복사합니다. 파일로 저장하려면 그림을 마우스 오른쪽 버튼으로 누르세요.', copied: 'SVG로 복사했습니다. 편집할 수 있는 다이어그램이 담겨 있습니다.', copyFail: '브라우저가 복사를 허용하지 않았습니다.',
    loading: '편집기를 여는 중…', loadingDrawio: 'draw.io 편집기를 내려받는 중(약 7MB)…', fail: '편집기를 열지 못했습니다.', failDrawio: 'draw.io 편집기를 내려받지 못했습니다. 편집하려면 인터넷 연결이 필요합니다. 보기만 할 때는 필요 없습니다.',
    badFile: '{name}에서 편집할 수 있는 파일이 아닙니다.', otherKind: '{name} 파일입니다. {name} 블록을 추가해서 여세요.', full: '너무 커서 저장할 수 없습니다. 다이어그램 하나에 약 250KB까지 담을 수 있습니다. 이미지를 빼거나 줄이거나, 다이어그램을 나누세요.',
    saveFail: '저장하지 못했습니다: {why}', waiting: '마지막 변경이 아직 저장되지 않았습니다. 편집을 다시 켜면 저장됩니다.',
  },
  ja: {
    kw: '図 ダイアグラム フローチャート 構成図', hint: 'ページ上でそのまま編集できる図', snap: '{name} の図', empty: '空の図', create: '新しい図', open: 'ファイルを開く…', edit: '編集', done: '完了', discard: '保存せずに閉じる', retry: '再試行',
    copy: 'SVG をコピー', copyTip: '編集可能な図を含む SVG テキストとしてコピーします。ファイルに保存するには、図を右クリックしてください。', copied: 'SVG としてコピーしました。編集可能な図が含まれています。', copyFail: 'ブラウザがコピーを許可しませんでした。',
    loading: 'エディタを開いています…', loadingDrawio: 'draw.io エディタをダウンロードしています（約 7 MB）…', fail: 'エディタを開けませんでした。', failDrawio: 'draw.io エディタをダウンロードできませんでした。編集にはインターネット接続が必要です。表示だけなら不要です。',
    badFile: '{name} で編集できるファイルではありません。', otherKind: '{name} のファイルです。{name} ブロックを追加して開いてください。', full: '大きすぎて保存できません。1 つの図に保存できるのは約 250 KB までです。画像を減らすか小さくするか、図を分けてください。',
    saveFail: '保存できませんでした: {why}', waiting: '最後の変更はまだ保存されていません。編集をもう一度オンにすると保存されます。',
  },
  zh: {
    kw: '图表 流程图 架构图 示意图', hint: '直接在页面中编辑的图表', snap: '{name} 图表', empty: '空图表', create: '新建图表', open: '打开文件…', edit: '编辑', done: '完成', discard: '不保存并关闭', retry: '重试',
    copy: '复制 SVG', copyTip: '复制为 SVG 文本，其中包含可编辑的图表。要保存为文件，请右键点击图片。', copied: '已复制为 SVG，其中包含可编辑的图表。', copyFail: '浏览器不允许复制。',
    loading: '正在打开编辑器…', loadingDrawio: '正在下载 draw.io 编辑器（约 7 MB）…', fail: '无法打开编辑器。', failDrawio: '无法下载 draw.io 编辑器。编辑需要联网，仅查看则不需要。',
    badFile: '{name} 无法编辑此文件。', otherKind: '这是 {name} 文件。请添加 {name} 块来打开。', full: '图表过大，无法保存。每个图表最多约 250 KB。请删除或缩小图片，或拆分图表。',
    saveFail: '未能保存：{why}', waiting: '最后的更改尚未保存。重新开启编辑后会自动保存。',
  },
  es: {
    kw: 'diagrama flujo esquema arquitectura', hint: 'Diagrama que se edita en la propia página', snap: 'Diagrama de {name}', empty: 'Diagrama vacío', create: 'Nuevo diagrama', open: 'Abrir archivo…', edit: 'Editar', done: 'Listo', discard: 'Cerrar sin guardar', retry: 'Reintentar',
    copy: 'Copiar SVG', copyTip: 'Copia la imagen como texto SVG, con el diagrama editable dentro. Para guardarla como archivo, haz clic derecho en la imagen.', copied: 'Copiado como SVG. El diagrama editable va dentro.', copyFail: 'El navegador no permitió copiar.',
    loading: 'Abriendo el editor…', loadingDrawio: 'Descargando el editor draw.io (unos 7 MB)…', fail: 'No se pudo abrir el editor.', failDrawio: 'No se pudo descargar el editor draw.io. Para editar hace falta conexión a internet; para ver el diagrama, no.',
    badFile: 'Este archivo no se puede editar con {name}.', otherKind: 'Es un archivo de {name}. Añade un bloque {name} para abrirlo.', full: 'Demasiado grande para guardarlo: un diagrama admite unos 250 KB. Quita o reduce imágenes, o divídelo.',
    saveFail: 'No se guardó: {why}', waiting: 'El último cambio aún no se ha guardado. Se guardará cuando vuelvas a activar la edición.',
  },
  fr: {
    kw: 'diagramme schéma organigramme architecture', hint: 'Diagramme à modifier directement dans la page', snap: 'Diagramme {name}', empty: 'Diagramme vide', create: 'Nouveau diagramme', open: 'Ouvrir un fichier…', edit: 'Modifier', done: 'Terminé', discard: 'Fermer sans enregistrer', retry: 'Réessayer',
    copy: 'Copier le SVG', copyTip: 'Copie l’image en texte SVG, avec le diagramme modifiable à l’intérieur. Pour l’enregistrer dans un fichier, faites un clic droit sur l’image.', copied: 'Copié en SVG. Le diagramme modifiable est à l’intérieur.', copyFail: 'Le navigateur n’a pas autorisé la copie.',
    loading: 'Ouverture de l’éditeur…', loadingDrawio: 'Téléchargement de l’éditeur draw.io (environ 7 Mo)…', fail: 'L’éditeur ne s’est pas ouvert.', failDrawio: 'Impossible de télécharger l’éditeur draw.io. La modification nécessite une connexion internet, pas l’affichage.',
    badFile: '{name} ne peut pas modifier ce fichier.', otherKind: 'C’est un fichier {name}. Ajoutez un bloc {name} pour l’ouvrir.', full: 'Trop volumineux pour être enregistré : un diagramme peut contenir environ 250 Ko. Retirez ou réduisez des images, ou divisez-le.',
    saveFail: 'Non enregistré : {why}', waiting: 'La dernière modification n’est pas encore enregistrée. Elle le sera quand vous réactiverez l’édition.',
  },
})
