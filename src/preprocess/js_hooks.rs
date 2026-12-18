use regex::{Captures, Regex};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::OnceLock;

#[derive(Default, Debug)]
pub struct HookDiagnostics {
    pub platform_api: AtomicUsize,
    pub redux_store: AtomicUsize,
    pub uri: AtomicUsize,
    pub show_notification: AtomicUsize,
    pub context_menu_v2: AtomicUsize,
    pub graphql: AtomicUsize,
    pub tippy: AtomicUsize,
    pub snackbar: AtomicUsize,
}

#[derive(Debug, Clone)]
pub struct HookSummary {
    pub platform_api: usize,
    pub redux_store: usize,
    pub uri: usize,
    pub show_notification: usize,
    pub context_menu_v2: usize,
    pub graphql: usize,
    pub tippy: usize,
    pub snackbar: usize,
}

impl HookDiagnostics {
    pub fn summary(&self) -> HookSummary {
        HookSummary {
            platform_api: self.platform_api.load(Ordering::Relaxed),
            redux_store: self.redux_store.load(Ordering::Relaxed),
            uri: self.uri.load(Ordering::Relaxed),
            show_notification: self.show_notification.load(Ordering::Relaxed),
            context_menu_v2: self.context_menu_v2.load(Ordering::Relaxed),
            graphql: self.graphql.load(Ordering::Relaxed),
            tippy: self.tippy.load(Ordering::Relaxed),
            snackbar: self.snackbar.load(Ordering::Relaxed),
        }
    }
}

impl HookSummary {
    /// Core hooks required for `window.Spicetify` to function reliably.
    pub fn is_healthy(&self) -> bool {
        self.platform_api > 0 && self.uri > 0
    }
}

pub fn disable_sentry(input: &str) -> String {
    input.replace("/864e5<30", "<0")
}

pub fn disable_logging(input: &str) -> String {
    static PATTERNS: OnceLock<Vec<(Regex, &'static str)>> = OnceLock::new();
    let patterns = PATTERNS.get_or_init(|| {
        vec![
            (Regex::new(r"sp://logging/v3/\w+").unwrap(), ""),
            (Regex::new(r#"[^"/]+/[^"/]+/(?:public/)?v3/events"#).unwrap(), ""),
            (Regex::new(r#"key:"registerEventListeners",value:function\(\)\{"#).unwrap(), "${0}return;"),
            (Regex::new(r#"key:"logInteraction",value:function\([\w,]+\)\{"#).unwrap(), "${0}return {interactionId:null,pageInstanceId:null};"),
            (Regex::new(r#"key:"logNonAuthInteraction",value:function\([\w,]+\)\{"#).unwrap(), "${0}return {interactionId:null,pageInstanceId:null};"),
            (Regex::new(r#"key:"logImpression",value:function\([\w,]+\)\{"#).unwrap(), "${0}return;"),
            (Regex::new(r#"key:"logNonAuthImpression",value:function\([\w,]+\)\{"#).unwrap(), "${0}return;"),
            (Regex::new(r#"key:"logNavigation",value:function\([\w,]+\)\{"#).unwrap(), "${0}return;"),
            (Regex::new(r#"key:"handleBackgroundStates",value:function\(\)\{"#).unwrap(), "${0}return;"),
            (Regex::new(r#"key:"createLoggingParams",value:function\([\w,]+\)\{"#).unwrap(), "${0}return;"),
            (Regex::new(r#"key:"initSendingEvents",value:function\(\)\{"#).unwrap(), "${0}return;"),
            (Regex::new(r#"key:"flush",value:function\(\)\{"#).unwrap(), "${0}return;"),
            (Regex::new(r#"key:"lastFlush",value:function\(\)\{"#).unwrap(), "${0}return Promise.resolve({fired:true});"),
            (Regex::new(r#"key:"addItemInEventsStorage",value:function\([^)]*\)\s*\{"#).unwrap(), "${0}return;"),
            (Regex::new(r#"key:"createLoggingParams",value:function\([^)]*\)\s*\{"#).unwrap(), "${0}return {interactionIds:null,pageInstanceIds:null};"),
            (Regex::new(r#"key:"addEventsToESSData",value:function\([^)]*\)\s*\{"#).unwrap(), "${0}return;"),
            (Regex::new(r"registerEventListeners\([^)]*\)\s*\{").unwrap(), "${0}return;"),
            (Regex::new(r"logInteraction\([^)]*\)\s*\{").unwrap(), "${0}return {interactionId:null,pageInstanceId:null};"),
            (Regex::new(r"logImpression\([^)]*\)\s*\{").unwrap(), "${0}return;"),
            (Regex::new(r"logNavigation\([^)]*\)\s*\{").unwrap(), "${0}return;"),
            (Regex::new(r"handleBackgroundStates\([^)]*\)\s*\{").unwrap(), "${0}return;"),
            (Regex::new(r"initSendingEvents\([^)]*\)\s*\{").unwrap(), "${0}return;"),
            (Regex::new(r"sendEvents\([^)]*\)\s*\{").unwrap(), "${0}return;"),
            (Regex::new(r"storeEvent\([^)]*\)\s*\{").unwrap(), "${0}return;"),
            (Regex::new(r"lastFlush\([^)]*\)\s*\{").unwrap(), "${0}return Promise.resolve({fired:true});"),
            (Regex::new(r"addItemInEventsStorage\([^)]*\)\s*\{").unwrap(), "${0}return;"),
            (Regex::new(r"createLoggingParams\([^)]*\)\s*\{").unwrap(), "${0}return {interactionIds:null,pageInstanceIds:null};"),
            (Regex::new(r"addEventsToESSData\([^)]*\)\s*\{").unwrap(), "${0}return;"),
        ]
    });

    let mut out = input.to_string();
    for (re, repl) in patterns {
        out = re.replace_all(&out, *repl).into_owned();
    }
    out
}

pub fn additional_patches(input: &str, diag: &HookDiagnostics) -> String {
    static NOW_PLAYING_RE: OnceLock<Regex> = OnceLock::new();
    static GQL_NEW_RE: OnceLock<Regex> = OnceLock::new();

    let np_re = NOW_PLAYING_RE.get_or_init(|| {
        Regex::new(r"\(0,([\w$]+)\.jsx\)\([\w$]+\.[\w$]+,\{([^{}]*\bcanToggleCanvas:[^{}]*)\}\)")
            .unwrap()
    });
    let gql_re = GQL_NEW_RE.get_or_init(|| {
        Regex::new(r#"(=new [\w_\$][\w_\$\d]*\.[\w_\$][\w_\$\d]*\("(\w+)","(query|mutation)","[\w\d]{64}",null\))"#)
            .unwrap()
    });

    let out = np_re.replace_all(input, |caps: &Captures| {
        let props = format!(",{}", &caps[2]);
        if !props.contains(",context:") || !props.contains(",item:") {
            return caps[0].to_string();
        }
        format!(
            "(0,{}.jsx)(Spicetify.ContextMenuV2._Provider,{{children:{}}})",
            &caps[1], &caps[0]
        )
    });

    let out = gql_re.replace_all(&out, |caps: &Captures| {
        diag.graphql.fetch_add(1, Ordering::Relaxed);
        format!("=Spicetify.GraphQL.Definitions[\"{}\"]{}", &caps[2], &caps[1])
    });

    out.into_owned()
}

pub fn expose_apis_main(input: &str, diag: &HookDiagnostics) -> String {
    static CTX_FIND_RE: OnceLock<Regex> = OnceLock::new();
    static REACT_REF_RE: OnceLock<Regex> = OnceLock::new();
    static CTX_CAND_RE: OnceLock<Regex> = OnceLock::new();
    static CTX_OLD_CAND_RE: OnceLock<Regex> = OnceLock::new();
    static CTX_INJECT_RE: OnceLock<Regex> = OnceLock::new();

    let mut out = input.to_string();

    // ContextMenuV2 provider injection
    let ctx_find = CTX_FIND_RE
        .get_or_init(|| Regex::new(r#".*(?:value:"contextmenu"|"[^"]*":"context-menu")"#).unwrap());
    if let Some(m) = ctx_find.find(&out) {
        let cropped = m.as_str();
        let react_re = REACT_REF_RE
            .get_or_init(|| Regex::new(r"([a-zA-Z_\$][\w\$]*)\.useRef").unwrap());
        if let Some(last_react) = react_re.captures_iter(cropped).last() {
            let react = last_react[1].to_string();
            let cand_re = CTX_CAND_RE.get_or_init(|| {
                Regex::new(r"\(\{[^}]*menu:([a-zA-Z_\$][\w\$]*),[^}]*trigger:([a-zA-Z_\$][\w\$]*),[^}]*triggerRef:([a-zA-Z_\$][\w\$]*)").unwrap()
            });
            let old_cand_re = CTX_OLD_CAND_RE.get_or_init(|| {
                Regex::new(r"([a-zA-Z_\$][\w\$]*)=[\w_$]+\.menu[^}]*,([a-zA-Z_\$][\w\$]*)=[\w_$]+\.trigger[^}]*,([a-zA-Z_\$][\w\$]*)=[\w_$]+\.triggerRef").unwrap()
            });

            let (menu, trigger, target) = if let Some(c) = old_cand_re.captures_iter(cropped).last() {
                (c[1].to_string(), c[2].to_string(), c[3].to_string())
            } else if let Some(c) = cand_re.captures_iter(cropped).last() {
                (c[1].to_string(), c[2].to_string(), c[3].to_string())
            } else {
                ("e.menu".into(), "e.trigger".into(), "e.triggerRef".into())
            };

            let inject_re = CTX_INJECT_RE.get_or_init(|| {
                Regex::new(r#"\(0,([\w_$]+)\.jsx\)\((?:[\w_$]+\.[\w_$]+,\{value:"contextmenu"[^}]+\}\)\}\)|"[\w-]+",\{[^}]+:"context-menu"[^}]+\}\))"#).unwrap()
            });

            out = inject_re
                .replace_all(&out, |caps: &Captures| {
                    diag.context_menu_v2.fetch_add(1, Ordering::Relaxed);
                    format!(
                        "(0,{}.jsx)((Spicetify.ContextMenuV2._context||(Spicetify.ContextMenuV2._context={}.createContext(null))).Provider,{{value:{{props:{}?.props,trigger:{},target:{}}},children:{}}})",
                        &caps[1], react, menu, trigger, target, &caps[0]
                    )
                })
                .into_owned();
        }
    }

    // Main XPUI patches
    static SHOW_NOTIF_RE: OnceLock<Regex> = OnceLock::new();
    static EXCL_SHOWS_RE: OnceLock<Regex> = OnceLock::new();
    static STAR_WARS_RE: OnceLock<Regex> = OnceLock::new();
    static DATA_TESTID_RE: OnceLock<Regex> = OnceLock::new();
    static PLATFORM_API_RE: OnceLock<Regex> = OnceLock::new();
    static REDUX_STORE_RE: OnceLock<Regex> = OnceLock::new();
    static PLATFORM_PROVIDER_RE: OnceLock<Regex> = OnceLock::new();
    static POPUP_LYRICS_RE: OnceLock<Regex> = OnceLock::new();
    static CUSTOM_SNACKBAR_RE: OnceLock<Regex> = OnceLock::new();
    static IMG_SNACKBAR_RE: OnceLock<Regex> = OnceLock::new();
    static NAV_COMP_RE: OnceLock<Regex> = OnceLock::new();

    out = SHOW_NOTIF_RE
        .get_or_init(|| Regex::new(r"(?:\w+ |,)([\w$]+)=(\([\w$]+=[\w$]+\.dispatch)").unwrap())
        .replace_all(&out, |c: &Captures| {
            diag.show_notification.fetch_add(1, Ordering::Relaxed);
            format!(
                r#";globalThis.Spicetify.showNotification=(message,isError=false,msTimeout)=>{}({{message,feedbackType:isError?"ERROR":"NOTICE",msTimeout}});const {}={}"#,
                &c[1], &c[1], &c[2]
            )
        })
        .into_owned();

    out = EXCL_SHOWS_RE
        .get_or_init(|| Regex::new(r#"\["spotify:show.+?\]"#).unwrap())
        .replace_all(&out, "[]")
        .into_owned();

    out = STAR_WARS_RE
        .get_or_init(|| {
            Regex::new(r"\w+\(\)\.createElement\(\w+,\{onChange:this\.handleSaberStateChange\}\),")
                .unwrap()
        })
        .replace_all(&out, "")
        .into_owned();

    out = DATA_TESTID_RE
        .get_or_init(|| Regex::new(r#""data-testid":("user-widget-link")?"#).unwrap())
        .replace_all(&out, |c: &Captures| {
            if c.get(1).is_some() {
                c[0].to_string()
            } else {
                r#""":"#.to_string()
            }
        })
        .into_owned();

    out = PLATFORM_API_RE
        .get_or_init(|| {
            Regex::new(r#"((?:setTitlebarHeight|registerFactory)[\w(){}<>:.,&$!=;""?!#%/\- ]+)(\{version:[a-zA-Z_\$][\w\$]*,)"#).unwrap()
        })
        .replace_all(&out, |c: &Captures| {
            diag.platform_api.fetch_add(1, Ordering::Relaxed);
            format!("{}Spicetify._platform={}", &c[1], &c[2])
        })
        .into_owned();

    out = REDUX_STORE_RE
        .get_or_init(|| {
            Regex::new(r"(,[\w$]+=)(([$\w,.:=;(){}]+\(\{session:[\w$]+,features:[\w$]+,seoExperiment:[\w$]+\}))").unwrap()
        })
        .replace_all(&out, |c: &Captures| {
            diag.redux_store.fetch_add(1, Ordering::Relaxed);
            format!("{}Spicetify.Platform.ReduxStore={}", &c[1], &c[2])
        })
        .into_owned();

    out = PLATFORM_PROVIDER_RE
        .get_or_init(|| {
            Regex::new(r"(,[$\w]+=)((function\([\w$]{1}\)\{var [\w$]+=[\w$]+\.platform,[\w$]+=[\w$]+\.children,)|(\(\{platform:[\w$]+,children:[\w$]+\}\)=>\{))").unwrap()
        })
        .replace_all(&out, "${1}Spicetify.ReactComponent.PlatformProvider=${2}")
        .into_owned();

    out = POPUP_LYRICS_RE
        .get_or_init(|| {
            Regex::new(r"document\.pictureInPictureElement&&\(\w+\.current=[!\w]+,document\.exitPictureInPicture\(\)\),\w+\.current=null").unwrap()
        })
        .replace_all(&out, "")
        .into_owned();

    out = CUSTOM_SNACKBAR_RE
        .get_or_init(|| Regex::new(r"(=)[^=]*\(\)\.enqueueCustomSnackbar;").unwrap())
        .replace_all(&out, |c: &Captures| {
            diag.snackbar.fetch_add(1, Ordering::Relaxed);
            format!("=Spicetify.Snackbar.enqueueCustomSnackbar{};", &c[0])
        })
        .into_owned();

    out = IMG_SNACKBAR_RE
        .get_or_init(|| Regex::new(r"(=)(\(\(\{[^}]*,\s*imageSrc)").unwrap())
        .replace_all(&out, "${1}Spicetify.Snackbar.enqueueImageSnackbar=${2}")
        .into_owned();

    out = NAV_COMP_RE
        .get_or_init(|| {
            Regex::new(r"(;const [\w\d]+=)((?:\(0,[\w\d]+\.memo\))[\(\d,\w\.\){:}=]+=[\d\w]+\.[\d\w]+\.getLocaleForURLPath\(\))").unwrap()
        })
        .replace(&out, "${1}Spicetify.ReactComponent.Navigation=${2}")
        .into_owned();

    patch_context_menu_v2(&out, diag)
}

fn patch_context_menu_v2(input: &str, diag: &HookDiagnostics) -> String {
    static COMP_RE: OnceLock<Regex> = OnceLock::new();
    static CHILDREN_RE: OnceLock<Regex> = OnceLock::new();
    static LEGACY_RE: OnceLock<Regex> = OnceLock::new();

    let comp_re = COMP_RE.get_or_init(|| {
        Regex::new(r"function\(\{((?:[^{}]|\{[^{}]*\})*)\},[\w$]+\)\{").unwrap()
    });
    let children_re =
        CHILDREN_RE.get_or_init(|| Regex::new(r"(?:^|,)\s*children\s*:\s*([\w$]+)").unwrap());

    let mut insertion_index: Option<usize> = None;
    let mut children_var = String::new();

    for caps in comp_re.captures_iter(input) {
        let props = &caps[1];
        if !props.contains("onClose:")
            || !props.contains("getInitialFocusElement:")
            || !props.contains("disableV2LeadingSlot:")
            || props.contains("withDefaultClassNames:")
        {
            continue;
        }
        let Some(cm) = children_re.captures(props) else {
            continue;
        };
        if insertion_index.is_some() {
            insertion_index = None;
            children_var.clear();
            break;
        }
        insertion_index = Some(caps.get(0).unwrap().end());
        children_var = cm[1].to_string();
    }

    if let Some(idx) = insertion_index {
        diag.context_menu_v2.fetch_add(1, Ordering::Relaxed);
        let patch = format!(
            "{children_var}=[Spicetify.ContextMenuV2.renderItems(),{children_var}].flat();"
        );
        let mut out = String::with_capacity(input.len() + patch.len());
        out.push_str(&input[..idx]);
        out.push_str(&patch);
        out.push_str(&input[idx..]);
        return out;
    }

    let legacy_re =
        LEGACY_RE.get_or_init(|| Regex::new(r#"("Menu".+?children:)([\w$][\w$\d]*)"#).unwrap());
    legacy_re
        .replace(input, |c: &Captures| {
            diag.context_menu_v2.fetch_add(1, Ordering::Relaxed);
            format!("{}[Spicetify.ContextMenuV2.renderItems(),{}].flat()", &c[1], &c[2])
        })
        .into_owned()
}

pub fn expose_apis_vendor(input: &str, diag: &HookDiagnostics) -> String {
    static URI_PROTO_RE: OnceLock<Regex> = OnceLock::new();
    static URI_OBJ_RE: OnceLock<Regex> = OnceLock::new();
    static URI_BLOCK_RE: OnceLock<Regex> = OnceLock::new();
    static STYLED_RE: OnceLock<Regex> = OnceLock::new();
    static TIPPY_RE: OnceLock<Regex> = OnceLock::new();
    static FLIPPER_RE: OnceLock<Regex> = OnceLock::new();
    static SNACKBAR_RE: OnceLock<Regex> = OnceLock::new();

    let mut out = URI_PROTO_RE
        .get_or_init(|| Regex::new(r",(\w+)\.prototype\.toAppType").unwrap())
        .replace_all(input, |c: &Captures| {
            diag.uri.fetch_add(1, Ordering::Relaxed);
            format!(",(globalThis.Spicetify.URI={}){}", &c[1], &c[0])
        })
        .into_owned();

    if !out.contains("Spicetify.URI") {
        let uri_obj_re = URI_OBJ_RE.get_or_init(|| {
            Regex::new(r"(?:class ([\w$_]+)\{constructor|([\w$_]+)=function\(\)\{function ?[\w$_]+)\([\w$.,={}]+\)\{[\w !?:=.,>&(){}\[\];]*this\.hasBase62Id").unwrap()
        });
        if let Some(caps) = uri_obj_re.captures(&out) {
            let is_iife = caps.get(1).is_none();
            let sym = caps
                .get(1)
                .or_else(|| caps.get(2))
                .map(|m| m.as_str().to_string())
                .unwrap_or_default();

            let block_re = URI_BLOCK_RE.get_or_init(|| {
                Regex::new(r"\{(?:constructor|function ?[\w$_]+)\([\w$.,={}]+\)\{[\w !?:=.,>&(){}\[\];]*this\.hasBase62Id").unwrap()
            });
            if let Some(mut uri_block) = seek_to_close_delim(&out, block_re, b'{', b'}') {
                if is_iife {
                    uri_block.push_str("()");
                }
                let replacement = format!("{uri_block};Spicetify.URI={sym};");
                out = out.replacen(&uri_block, &replacement, 1);
                diag.uri.fetch_add(1, Ordering::Relaxed);
            }
        }
    }

    out = STYLED_RE
        .get_or_init(|| Regex::new(r"(\w+ [\w$_]+)=[\w$_]+\([\w$_]+>>>0\)").unwrap())
        .replace_all(&out, "${1}=Spicetify._getStyledClassName(arguments,this)")
        .into_owned();

    out = TIPPY_RE
        .get_or_init(|| Regex::new(r"([\w\$_]+)\.setDefaultProps=").unwrap())
        .replace_all(&out, |c: &Captures| {
            diag.tippy.fetch_add(1, Ordering::Relaxed);
            format!("Spicetify.Tippy={};{}", &c[1], &c[0])
        })
        .into_owned();

    out = FLIPPER_RE
        .get_or_init(|| {
            Regex::new(r"([\w$]+)=((?:function|\()([\w$.,{}()= ]+(?:springConfig|overshootClamping)){2})").unwrap()
        })
        .replace_all(&out, "${1}=Spicetify.ReactFlipToolkit.spring=${2}")
        .into_owned();

    out = SNACKBAR_RE
        .get_or_init(|| {
            Regex::new(r"\w+\s*=\s*\w\.call\(this,[^)]+\)\s*\|\|\s*this\)\.enqueueSnackbar")
                .unwrap()
        })
        .replace_all(&out, |c: &Captures| {
            diag.snackbar.fetch_add(1, Ordering::Relaxed);
            format!("Spicetify.Snackbar={}", &c[0])
        })
        .into_owned();

    out
}

/// Finds `pattern` in `content` and expands forward until balanced `open`/`close` delimiters close.
pub fn seek_to_close_delim(content: &str, pattern: &Regex, open: u8, close: u8) -> Option<String> {
    let m = pattern.find(content)?;
    let bytes = content.as_bytes();
    let start = m.start();
    let mut depth = 0i32;
    let mut started = false;

    for (i, &b) in bytes[start..].iter().enumerate() {
        if b == open {
            depth += 1;
            started = true;
        } else if b == close {
            depth -= 1;
            if started && depth == 0 {
                return Some(content[start..=start + i].to_string());
            }
        }
    }
    None
}
