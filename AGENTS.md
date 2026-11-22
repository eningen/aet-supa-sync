<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep AET inference deterministic and independent of external AI APIs; learned news remains source-grounded rather than invented article detail.
- Keep dialogue preferences and exact test-validated repair pairs in dedicated browser-safe public modules; fresh audits must bypass both so capability scores cannot come from memorized answers.
- Apply stored repairs only to identical code and retest them in the development sandbox; a passing test set is not permission to publish or evidence of arbitrary game-generation ability.
- Store only versioned allowlisted skill IDs and independent evidence in Cloud; implementations stay local so learned data never executes arbitrary code. Fresh audits bypass skills; skill transfer tests use held-out inputs separately.
- Grade code with a bounded AST interpreter rather than host eval because deployed Workers prohibit dynamic code generation. Scheduled skill validation uses a separate managed callback; preserve legacy unmanaged training schedules.
- Keep chat knowledge/experience/skill reads in bounded, deduplicated stale-while-revalidate resources; refresh in parallel outside the answer path and retain per-answer sandbox skill checks so network speed never substitutes for evidence.
