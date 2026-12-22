use jacquard::common::types::collection::{Collection, RecordError};
use jacquard::common::types::string::{AtUri, Cid, Datetime};
use jacquard::common::xrpc::XrpcResp;
use jacquard::common::{BosStr, DefaultStr};
use jacquard_derive::LexiconSchema;
use serde::{Deserialize, Serialize, Serializer, ser::SerializeStruct};

pub(crate) const LANG_MAX_LEN: usize = 128;
pub(crate) const PROJECT_MAX_LEN: usize = 256;

#[derive(Debug, Clone, Deserialize, LexiconSchema)]
#[serde(rename_all = "camelCase")]
#[lexicon(nsid = "org.rishab.atcode.dailySummary", record, key = "any")]
pub struct DailySummary<S: BosStr = DefaultStr> {
    #[lexicon(max_length = 10)]
    pub day: S,

    #[lexicon(minimum = 0)]
    pub total_duration_seconds: i64,

    pub entries: Vec<Entry<S>>,

    pub updated_at: Datetime,
}

#[derive(Debug, Clone, Serialize, Deserialize, LexiconSchema)]
#[serde(rename_all = "camelCase")]
#[lexicon(nsid = "org.rishab.atcode.dailySummary", fragment = "entry")]
pub struct Entry<S: BosStr = DefaultStr> {
    #[lexicon(max_length = 128)]
    pub lang: S,

    #[lexicon(max_length = 256)]
    pub project: S,

    #[lexicon(minimum = 0)]
    pub duration_seconds: i64,

    #[lexicon(minimum = 0)]
    pub heartbeat_count: i64,
}

impl<S: BosStr + Serialize> Serialize for DailySummary<S> {
    fn serialize<Ser: Serializer>(&self, serializer: Ser) -> Result<Ser::Ok, Ser::Error> {
        let mut state = serializer.serialize_struct("DailySummary", 5)?;
        state.serialize_field("$type", "org.rishab.atcode.dailySummary")?;
        state.serialize_field("day", &self.day)?;
        state.serialize_field("totalDurationSeconds", &self.total_duration_seconds)?;
        state.serialize_field("entries", &self.entries)?;
        state.serialize_field("updatedAt", &self.updated_at)?;
        state.end()
    }
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DailySummaryGetRecordOutput<S: BosStr = DefaultStr> {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cid: Option<Cid<S>>,
    pub uri: AtUri<S>,
    pub value: DailySummary<S>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct DailySummaryRecord;

impl XrpcResp for DailySummaryRecord {
    const NSID: &'static str = "org.rishab.atcode.dailySummary";
    const ENCODING: &'static str = "application/json";
    type Output<S: BosStr> = DailySummaryGetRecordOutput<S>;
    type Err = RecordError;
}

impl<S: BosStr> Collection for DailySummary<S> {
    const NSID: &'static str = "org.rishab.atcode.dailySummary";
    type Record = DailySummaryRecord;
}

impl Collection for DailySummaryRecord {
    const NSID: &'static str = "org.rishab.atcode.dailySummary";
    type Record = DailySummaryRecord;
}
