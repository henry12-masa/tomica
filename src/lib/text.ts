const escapeHtml = (s: string) =>
	s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

/**
 * 見出しの「(No.1〜150)」や「No.121〜150」が途中で折り返されないように、ひとまとまりにする。
 * iPhone の Safari は文節での折り返し(word-break: auto-phrase)に対応していないため、HTMLで指定する。
 * 戻り値はHTML(set:html で使う)。
 */
export function keepTogether(text: string) {
	return escapeHtml(text).replace(/(\([^()]{1,16}\)|No\.\d+(?:〜\d+)?)/g, '<span class="nobr">$1</span>');
}
