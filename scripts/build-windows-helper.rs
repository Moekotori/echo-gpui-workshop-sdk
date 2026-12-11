fn main() {
    println!("cargo:rerun-if-changed=../../scripts/build-windows-helper.rs");
    #[cfg(windows)]
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows") {
        const ASSETS: &str = "../echo-gpui/assets/windows";
        let resource = format!("{ASSETS}/echo-icon.rc");
        println!("cargo:rerun-if-changed={resource}");
        println!("cargo:rerun-if-changed={ASSETS}/echo.ico");
        embed_resource::compile(resource, embed_resource::ParamsIncludeDirs([ASSETS]))
            .manifest_required()
            .expect("embed the ECHO Windows icon");
    }
}
