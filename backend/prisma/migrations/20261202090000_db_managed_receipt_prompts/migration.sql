BEGIN;
ALTER TABLE "ApiUsageLog" ADD COLUMN "repairPromptTemplateId" INTEGER, ADD COLUMN "repairPromptTemplateVersion" INTEGER, ADD COLUMN "repairPromptFingerprint" CHAR(64);
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM "FamilyGroup" g LEFT JOIN "PromptTemplate" p ON p."familyGroupId"=g.id AND p.key='RECEIPT_ANALYSIS' AND p."isActive" GROUP BY g.id HAVING count(p.id) <> 1) THEN RAISE EXCEPTION 'Each household must have exactly one active receipt prompt'; END IF;
  IF EXISTS (SELECT 1 FROM "PromptTemplate" WHERE key='RECEIPT_ANALYSIS_REPAIR') THEN RAISE EXCEPTION 'Repair prompt already exists'; END IF;
END $$;
CREATE TEMP TABLE receipt_prompt_migration ON COMMIT DROP AS SELECT * FROM "PromptTemplate" WHERE key='RECEIPT_ANALYSIS' AND "isActive";
UPDATE "PromptTemplate" SET "isActive"=false, "updatedAt"=now() WHERE id IN (SELECT id FROM receipt_prompt_migration);
INSERT INTO "PromptTemplate" ("familyGroupId",key,name,description,"systemPrompt","domainHints","isActive",version,"createdAt","updatedAt") SELECT "familyGroupId",key,name,description,"systemPrompt" || $initial$

### 読み取りの確認
店舗名はレシートに印字された表記を忠実に転記し、アルファベットとカタカナを勝手に変換しない。店舗名、購入日時、合計金額が読み取れない場合は推測や現在日時を使わず、その項目を null とする。日時は日付だけ分かる場合は YYYY-MM-DD とする。

### 明細・値引き・税額の読み取り
商品名、単価、数量は画像に印字された値を優先し、合計を合わせるために商品単価や数量を推測して変更しない。複数個の行は印字された単価と数量を使う。
行合計、単価、数量を別々に確認する。例えば「200円（@100円 × 2個）」なら単価100円・数量2個であり、200円は行合計である。数量が印字されていれば1個に置き換えず、行合計を単価にしない。不明な値は推測しない。
商品直下または小計付近のマイナス額は、値引きという文字がなくても「感謝デー」等の印字を確認し、商品価格に配分せず符号付きの別明細として抽出する。値下対象額や税の内訳、支払額を値引きとして重複計上しない。
taxAmount は明細合計に別途加算される外税のみとする。税込価格に含まれる内税の表示は再加算せず、外税がない場合は 0 とする。税込・税抜の根拠を画像で確認する。
例えば税込の明細合計が108円で、税の内訳が「内税8円」と印字されていても、8円は108円に含まれるため taxAmount は0とする。一方、税抜の明細合計100円に「外税8円」を加えて合計108円と印字されている場合、taxAmount は8とする。税率ごとの税額が複数印字されても、内税の内訳を外税として足さない。画像に根拠がない税額は推測しない。$initial$,"domainHints",true,version+1,now(),now() FROM receipt_prompt_migration;
INSERT INTO "PromptTemplate" ("familyGroupId",key,name,description,"systemPrompt","domainHints","isActive",version,"createdAt","updatedAt") SELECT id,'RECEIPT_ANALYSIS_REPAIR','レシート再解析','算術不整合時の再解析指示',$repair$前回の解析結果に算術不整合があります。画像をもう一度確認し、見落とした値引き行、数量、税込・税抜と外税を再点検してください。合計を合わせるためだけに印字と異なる単価・数量・値引きを作ったり、全体値引きを商品単価に配分したりしないでください。画像から確認できた値を返し、不明な箇所を推測で補わないでください。$repair$,NULL,true,1,now(),now() FROM "FamilyGroup";
COMMIT;
