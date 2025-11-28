use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Arc;
use tokio::sync::RwLock;

#[derive(Debug, Clone, Serialize, Deserialize)]
struct TransferEvent {
    from: String,
    to: String,
    amount: String,
    nonce: String,
    target_chain_id: u64,
    tx_hash: String,
    chain_id: u64,
    timestamp: u64,
}

#[derive(Clone)]
struct BridgeConfig {
    rpc_url: String,
    bridge_address: String,
    chain_id: u64,
    private_key: String,
}

struct AppState {
    chain1_config: BridgeConfig,
    chain2_config: BridgeConfig,
    transfers: Arc<RwLock<Vec<TransferEvent>>>,
    pending_transfers: Arc<RwLock<HashMap<String, TransferEvent>>>,
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    dotenv::dotenv().ok();

    let chain1_rpc = std::env::var("CHAIN1_RPC_URL")
        .unwrap_or_else(|_| "http://localhost:8545".to_string());
    let chain2_rpc = std::env::var("CHAIN2_RPC_URL")
        .unwrap_or_else(|_| "http://localhost:8546".to_string());
    let chain1_bridge = std::env::var("CHAIN1_BRIDGE_ADDRESS")
        .unwrap_or_else(|_| "0x0000000000000000000000000000000000000000".to_string());
    let chain2_bridge = std::env::var("CHAIN2_BRIDGE_ADDRESS")
        .unwrap_or_else(|_| "0x0000000000000000000000000000000000000000".to_string());
    let private_key = std::env::var("PRIVATE_KEY")
        .unwrap_or_else(|_| "0x0000000000000000000000000000000000000000000000000000000000000000".to_string());

    let chain1_config = BridgeConfig {
        rpc_url: chain1_rpc.clone(),
        bridge_address: chain1_bridge,
        chain_id: 1,
        private_key: private_key.clone(),
    };

    let chain2_config = BridgeConfig {
        rpc_url: chain2_rpc.clone(),
        bridge_address: chain2_bridge,
        chain_id: 2,
        private_key,
    };

    let app_state = AppState {
        chain1_config,
        chain2_config,
        transfers: Arc::new(RwLock::new(Vec::new())),
        pending_transfers: Arc::new(RwLock::new(HashMap::new())),
    };

    println!("Starting cross-chain bridge relayer...");
    println!("Note: This is a simplified demo version.");
    println!("For full functionality, implement event monitoring with ethers-rs.");
    println!("Starting API server on http://127.0.0.1:8080");
    
    start_api_server(app_state).await?;

    Ok(())
}

async fn start_api_server(state: AppState) -> anyhow::Result<()> {
    use actix_web::{web, App, HttpServer, Result as ActixResult};
    use actix_cors::Cors;

    HttpServer::new(move || {
        let cors = Cors::default()
            .allow_any_origin()
            .allow_any_method()
            .allow_any_header();

        App::new()
            .wrap(cors)
            .app_data(web::Data::new(state.clone()))
            .route("/transfers", web::get().to(get_transfers))
            .route("/stats", web::get().to(get_stats))
            .route("/health", web::get().to(health_check))
    })
    .bind("127.0.0.1:8080")?
    .run()
    .await?;

    Ok(())
}

async fn get_transfers(state: web::Data<AppState>) -> ActixResult<web::Json<Vec<TransferEvent>>> {
    let transfers = state.transfers.read().await;
    Ok(web::Json(transfers.clone()))
}

async fn get_stats(state: web::Data<AppState>) -> ActixResult<web::Json<serde_json::Value>> {
    let transfers = state.transfers.read().await;
    let total = transfers.len();
    
    Ok(web::Json(serde_json::json!({
        "total_transfers": total,
        "total_amount": "0",
        "chain1_transfers": transfers.iter().filter(|t| t.chain_id == 1).count(),
        "chain2_transfers": transfers.iter().filter(|t| t.chain_id == 2).count(),
    })))
}

async fn health_check() -> ActixResult<web::Json<serde_json::Value>> {
    Ok(web::Json(serde_json::json!({
        "status": "ok",
        "service": "cross-chain-bridge-relayer"
    })))
}

impl Clone for AppState {
    fn clone(&self) -> Self {
        Self {
            chain1_config: self.chain1_config.clone(),
            chain2_config: self.chain2_config.clone(),
            transfers: Arc::clone(&self.transfers),
            pending_transfers: Arc::clone(&self.pending_transfers),
        }
    }
}

use actix_web;
